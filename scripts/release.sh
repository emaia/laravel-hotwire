#!/usr/bin/env bash
# Publish a release whose tag already contains its CHANGELOG entry.
#
# Usage: scripts/release.sh [--dry-run] <version> <notes-file>
#
# Prepends the notes to CHANGELOG.md, commits on main, creates the annotated
# tag on that commit, pushes both atomically and creates the GitHub release
# with the same notes. --dry-run runs every check and prints the CHANGELOG
# entry without changing anything.

set -euo pipefail

dry_run=0
if [[ "${1:-}" == "--dry-run" ]]; then
    dry_run=1
    shift
fi

if [[ $# -ne 2 ]]; then
    echo "Usage: scripts/release.sh [--dry-run] <version> <notes-file>" >&2
    exit 64
fi

version=$1
notes_src=$2
repo_url=https://github.com/emaia/laravel-hotwire

fail() {
    echo "release: $*" >&2
    exit 1
}

[[ $version =~ ^[0-9]+\.[0-9]+\.[0-9]+$ ]] || fail "version must be X.Y.Z, got '$version'"
[[ -s $notes_src ]] || fail "notes file '$notes_src' is missing or empty"

work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT

# Copy before changing directory so a relative notes path still resolves.
source_notes="$work/source.md"
cp "$notes_src" "$source_notes"

cd "$(git rev-parse --show-toplevel)"

[[ $(git branch --show-current) == main ]] || fail "run from main"
[[ -z $(git status --porcelain) ]] || fail "working tree is not clean"

git fetch --quiet --tags origin main
[[ $(git rev-parse HEAD) == $(git rev-parse origin/main) ]] || fail "main is not in sync with origin/main"

if git rev-parse -q --verify "refs/tags/$version" >/dev/null; then
    fail "tag $version already exists"
fi

previous=$(git tag --list '[0-9]*.[0-9]*.[0-9]*' | grep -E '^[0-9]+\.[0-9]+\.[0-9]+$' | sort -V | tail -n 1)
[[ -n $previous ]] || fail "no previous X.Y.Z tag found"
[[ $(printf '%s\n%s\n' "$previous" "$version" | sort -V | tail -n 1) == "$version" ]] \
    || fail "$version is not newer than $previous"

grep -qE "^## ${version//./\\.} " CHANGELOG.md && fail "CHANGELOG.md already has an entry for $version"

first_line=$(grep -m 1 -v '^[[:space:]]*$' "$source_notes")
[[ $first_line == '## '* ]] || fail "notes must start with a '## Title' heading"

notes="$work/notes.md"
full_changelog="**Full Changelog**: $repo_url/compare/$previous...$version"

if grep -q '\*\*Full Changelog\*\*' "$source_notes"; then
    grep -qF "$full_changelog" "$source_notes" \
        || fail "Full Changelog line must be: $full_changelog"
    cp "$source_notes" "$notes"
else
    sed -e :a -e '/^\n*$/{$d;N;ba' -e '}' "$source_notes" > "$notes"
    printf '\n%s\n' "$full_changelog" >> "$notes"
fi

# The CHANGELOG nests each release one heading level below its version line.
entry="$work/entry.md"
{
    printf '## %s - %s\n\n' "$version" "$(date -u +%F)"
    awk '/^[[:space:]]*(```|~~~)/ { fence = !fence }
         !fence && /^#{1,5} / { print "#" $0; next }
         { print }' "$notes"
    printf '\n'
} > "$entry"

if (( dry_run )); then
    cat "$entry"
    echo "release: dry run passed for $version (previous $previous); nothing was changed" >&2
    exit 0
fi

gh auth status >/dev/null 2>&1 || fail "gh is not authenticated"

awk -v entry="$entry" '
    !done && /^## / { while ((getline line < entry) > 0) print line; done = 1 }
    { print }
    END { if (!done) { printf "\n"; while ((getline line < entry) > 0) print line } }
' CHANGELOG.md > "$work/CHANGELOG.md"
mv "$work/CHANGELOG.md" CHANGELOG.md

git add CHANGELOG.md
git commit --quiet -m "Update CHANGELOG"
git tag -a "$version" -m "$version"

if ! git push --atomic origin main "refs/tags/$version"; then
    echo "release: push failed; the commit and tag exist only locally." >&2
    echo "  retry:  git push --atomic origin main refs/tags/$version" >&2
    echo "  undo:   git tag -d $version && git reset --hard origin/main" >&2
    exit 1
fi

if ! gh release create "$version" --verify-tag --title "$version" --notes-file "$notes"; then
    kept=$(mktemp "${TMPDIR:-/tmp}/release-notes-$version.XXXX.md")
    cp "$notes" "$kept"
    echo "release: tag $version is pushed but the GitHub release was not created." >&2
    echo "  retry:  gh release create $version --verify-tag --title $version --notes-file $kept" >&2
    exit 1
fi

echo "release: $version published — $repo_url/releases/tag/$version"
