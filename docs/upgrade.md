# Upgrade guide

Manual steps required when upgrading to a release that introduces a breaking change. The package follows semver `X.Y.Z`; **breaking visual changes** are also called out here because they aren't enforceable by code but can surprise apps relying on the prior appearance.

---

## Unreleased

### OpenStreetMap tile host

`<hw:map>` now requests tiles from `https://tile.openstreetmap.org` and links the credit to OpenStreetMap's
copyright page. If your Content Security Policy allows only `*.tile.openstreetmap.org`, add
`https://tile.openstreetmap.org` to `img-src`. The wildcard covers subdomains only.

Custom tile URLs and attribution overrides still work. See the [Map guide](components/map.md#openstreetmap-attribution)
for usage limits and how to switch providers.

### Built-in interface text follows the application locale

Components now translate their built-in text through `hotwire::ui` (see [Translations](translations.md)). An app whose
locale is `pt_BR` sees the Portuguese text without changes; other locales keep the English text through the fallback
locale. Props passed by the view are unaffected.

Copy Button and Lazy Image used JSON keys (`Copy`, `Copied`, `Loading image…`, `Image unavailable`). Move translations
of those keys to `lang/vendor/hotwire/{locale}/ui.php` under `copy_button` and `lazy_image`, or keep passing `label`
and `labels`.

### Multi Select stays open after deselection

Previously, `close-list-on-item-select` closed the list on both selection and deselection. It now closes only
when you select an individual option. Focus returns to the trigger unless your app moved it outside the panel.
With [`:max="1"`](components/multi-select.md#closing-after-selection), you can deselect and pick a replacement
without reopening the list between those steps.

If your app relies on closing after deselection too, keep `close-list-on-item-select` and add
`data-action="multi-select:unselect->multi-select#close"` to `<hw:multi-select>`.

### Overlays keep their rendering and style state on the parts that move

Modal, Alert Dialog, Drawer, Sheet and Image Viewer now start moving in the frame after the click, even around long
forms. Two contracts change to make that possible.

**Closed overlays stay rendered.** A closed overlay keeps `data-state="closed"` and `aria-hidden="true"`. Once its
backdrop and panel settle closed, the package stylesheet skips their contents with `content-visibility: hidden` and clips
their boxes, so reopening reuses the style and layout of the form inside. When the page is idle, each closed overlay
enters the browser's top layer and prepares that style and layout ahead of time, and it stays in the top layer from
then on. `hidden` no longer means closed: read `data-state` in
application code, and in browser tests assert that content inside the panel is hidden: the closed root and panel keep
boxes that neither paint nor take pointer input. Browsers without `content-visibility` (Safari before 18), and pages whose stylesheet does
not include the package structural CSS, keep hiding the root as before.

`inert` is no longer set while an overlay or floating surface opens or closes, because toggling it restyles the whole
content. A closing surface is hidden from assistive technology at once, focus returns to its trigger, and focus traps
skip content marked `aria-hidden="true"`. Drop assertions that expect `inert` on a closing surface.

**State selectors move onto the styled element.** Chrome invalidates styles by attribute name, so one rule like
`[data-state="open"] > [data-slot="x"]` makes every state change restyle each descendant with `data-slot`. The package
now writes each state onto the parts it styles, and its presets select them directly. Update custom presets and
application CSS the same way:

```diff
- [data-slot="sheet-overlay"][data-state="closed"] > [data-slot="sheet-content"] { opacity: 0; }
+ [data-slot="sheet-content"][data-state="closed"] { opacity: 0; }
```

| Component | Parts that now carry the state |
|-----------|--------------------------------|
| Modal, Alert Dialog, Drawer, Sheet, Image Viewer | Backdrop and panel (`*-backdrop`, `modal-positioner`, `alert-dialog-panel`, `drawer-popup`, `sheet-content`, `image-viewer-dialog`) carry `data-state` and `data-motion` |
| Image Viewer | Toolbar, arrows, caption, thumbnails and loading icon carry `data-motion` |
| Sidebar | `sidebar-backdrop` and `sidebar-container` carry `data-mobile-state`; `sidebar-rail` carries `data-state` |
| Lazy Image | Image, loading and unavailable parts |
| Navigation Menu | `navigation-menu-trigger-icon` |
| Read More | `read-more-viewport` |
| Pagination | `pagination-next` and its content and loading content |
| Side Panel | `side-panel-panel` and `side-panel-panel-content` |
| Attachment | `attachment-media`, `attachment-title` and `attachment-description` |
| File Upload | The dropzone's `empty-state-description` |

Avoid Tailwind's `group-data-[state=open]:` and similar ancestor state variants for the same reason. Never change an
inherited property such as `pointer-events`, `visibility` or `color` with the state of an overlay root or panel either:
every control inside inherits it, so each change restyles all of them. Overlay roots now always ignore pointer input and
their backdrops and panels always accept it. `drawer-overlay`
and `sheet-overlay` no longer carry preset styling, so `hotwire:make-preset` stops scaffolding them; style
`drawer-popup`, `sheet-content` and the backdrops instead.

### Navigation Menu links and submenu buttons

For an entry that both navigates and has a submenu, pair `.link` and `.trigger` with the same `value`. The link navigates;
the separate button opens the submenu on mouse, keyboard and touch. `.trigger` rejects `href` because it renders a button.
See [Links with submenus](components/navigation-menu.md#links-with-submenus) for the markup and accessible button label.

### Rich Text dependencies

Update the Rich Text dependencies together to Tiptap `3.35.2`, including any additional `@tiptap/*` extensions your app uses:

```bash
bun add @tiptap/core@3.35.2 @tiptap/pm@3.35.2 @tiptap/starter-kit@3.35.2 \
    @tiptap/extensions@3.35.2 @tiptap/extension-link@3.35.2 @tiptap/extension-underline@3.35.2
```

Rebuild your Vite assets after updating.

### Clear Input state moves to attributes and its event is renamed

`clear-input` now announces clearing as `clear-input:cleared` instead of `inputCleared`, following the package's
`identifier:event` convention. Update actions and listeners:

```diff
- data-action="inputCleared->auto-submit#submit"
+ data-action="clear-input:cleared->auto-submit#submit"
```

Its visual state no longer uses classes. The input carries `data-clear-input-filled` instead of `clear-input--touched`,
and the clear button carries `data-state="hidden|visible"` instead of the `hidden` utility class. Replace
`.clear-input--touched` in custom CSS with `[data-clear-input-filled]`. In hand-written markup, replace `class="hidden"`
on the clear button with `data-state="hidden"`: the controller toggles that attribute, and the package stylesheet no
longer safelists the `hidden` utility.

On `type="search"`, the clear button rendered by `<hw:input>` is also out of the tab order now, as the browser's native
search cancel button is: keyboard users clear a search with Escape. Other clearable types keep the button reachable
with Tab. Set `clear-tabbable` to override either default. The `clear-input:cleared` event no longer carries the click's
`detail`.

### Rich Text Toolbar drops the `is-active` class

`rich-text-toolbar` reflects the active formatting only through `aria-pressed="true|false"`. Replace `.is-active` in
custom toolbar CSS with `[aria-pressed="true"]`.

### Multi Select dispatches native `change`

Selecting or removing options in `<hw:multi-select>`, including select all and clear all, now dispatches a native
`change` event that bubbles from its hidden `<select>`. `change` listeners on an enclosing form or container, such as
conditional fields and `auto-submit` actions, now react to the multi-select. If an app handler listening to `change`
should ignore it, check `event.target`; handlers for `multi-select:change` keep working unchanged.

### Copy To Clipboard keeps the button when no success content is set

`copy-to-clipboard` without `success-content` used to empty its button after a copy. The button now stays as it is.
Failed clipboard writes no longer surface as unhandled errors in the console.

### Invalid overlay headers answer 400

Malformed or contradictory `X-Hotwire-Overlay-*` headers now throw `InvalidOverlayContextException` from
`wasFromOverlay()`, `overlayOrigin()` and `frame-or-page`, which Laravel answers with HTTP 400 and leaves out of error
reporting instead of a reported 500. So does a frame-only `frame-or-page` asked for an overlay host it does not declare.
The class extends `InvalidArgumentException`, so existing `catch` blocks and `rescue()` wrappers keep working and can be
removed. An invalid `host:` filter is still a plain `InvalidArgumentException`.

### Frame-backed overlay hosts derive their id from the frame

A Modal, Sheet or Drawer with a `frame` and no `id` now renders `hw-{family}-host-{frame}` (for example
`hw-modal-host-modal`) instead of a sequence id such as `hw-modal-page-3`. The old id depended on how many automatic
overlays the page rendered before the host, so a morph that changed that count replaced the host instead of updating it.
Automatic ids are not a selector contract; if CSS, scripts or tests targeted the old value, give the host an explicit
`id`. Automatic overlays of the same type rendered after a host in the same response move down one position in the
sequence.

### Stimulus installs from a pinned build

`hotwire:install` now adds `@hotwired/stimulus` from the [pinned build `f45f6138ea0e`](https://github.com/emaia/laravel-hotwire/releases/tag/stimulus-f45f6138ea0e)
instead of `^3.2.2` when the app does not already declare Stimulus. This build reduces retention of removed elements
with Stimulus actions when Turbo Streams, morphs or Frames update a region without unmounting its controller.
Imports stay `@hotwired/stimulus`.

Existing apps keep their Stimulus reference. To adopt the build, run the command for your package manager:

```bash
bun add -d https://github.com/emaia/laravel-hotwire/releases/download/stimulus-f45f6138ea0e/hotwired-stimulus-f45f6138ea0e.tgz
# npm install -D <url> · pnpm add -D <url> · yarn add -D <url>
```

Omit `-d` or `-D` if your app declares Stimulus in `dependencies` rather than `devDependencies`. Commit `package.json`
and the lockfile, then rebuild your Vite assets. To go back, restore your prior npm reference, refresh the lockfile
and rebuild. `hotwire:check` advises when your app still uses a package build that has been replaced; it never
switches it for you and does not ask apps with an npm version range to switch.

### Turbo installs from a pinned build

`hotwire:install` now adds `@hotwired/turbo` as a tarball built from upstream commit
[`5350970`](https://github.com/hotwired/turbo/tree/5350970b085d78adb59f89e660c19eef985bddfb) instead of `^8.0.23`.
That commit includes Turbo fixes the package relies on and that are not in an official release yet: cache notifications
are no longer sent to the visible page for promoted Frame visits ([#1555](https://github.com/hotwired/turbo/pull/1555)),
and replacing a Frame's contents no longer resets the scroll position in affected Chromium versions ([#1557](https://github.com/hotwired/turbo/pull/1557)).
The import stays `@hotwired/turbo`, so application code does not change.

Applications that already declare Turbo keep their version: re-running the installer never replaces an existing
reference. To adopt the build, replace the reference with your package manager, keeping Turbo in the section that
declares it today. `hotwire:install` adds it to `devDependencies`:

```bash
bun add -d https://github.com/emaia/laravel-hotwire/releases/download/turbo-5350970b085d/hotwired-turbo-5350970b085d.tgz
# npm install -D <url> · pnpm add -D <url> · yarn add -D <url>
```

If your app declares Turbo under `dependencies`, omit `-d`/`-D` (`bun add <url>`, `npm install <url>`, `pnpm add <url>`,
`yarn add <url>`). The flag decides the section the package manager writes to, and it moves an existing entry; a
deploy that skips development dependencies would then stop installing Turbo.

This rewrites `@hotwired/turbo` in `package.json` to the URL and records the tarball and its integrity hash in the
lockfile (`bun.lock`, `package-lock.json`, `pnpm-lock.yaml` or `yarn.lock`). Commit both files and rebuild your Vite
assets. Each build has its own URL, and published tarballs are never replaced, so a lockfile keeps resolving the same
bytes.

The build is temporary. When an official Turbo release includes these fixes, a later package version installs that
release from npm again; if another fix is needed before then, it publishes a newer build under a new URL. Either way
your reference stays as it is until you change it. `php artisan hotwire:check` reports when your app is on a build the
package has replaced and prints the exact command for the section your app uses, such as
`bun add -d @hotwired/turbo@^<version>` to return to npm.
Apps that kept a version range are never asked to switch.

### Input roots and native search clearing

Text-like `<hw:input>` controls now always render an `input-wrapper` root, with or without `clearable`. The class contract
stays consistent with the other native fields: `class` styles the input, and `wrapper-class` styles its root. Existing
clearable inputs keep their current class destinations. Inputs that previously had no wrapper may need outer-layout
utilities moved to `wrapper-class`:

```blade
{{-- Before --}}
<hw:input name="title" class="col-span-2 font-mono h-10" />

{{-- After --}}
<hw:input name="title" wrapper-class="col-span-2" class="font-mono h-10" />
```

Review width, flex/grid placement, margins and outer positioning that assumed the input itself was the outer layout item;
use `wrapper-class` when those utilities belong on the root. Typography, control height, border, background and native-state
variants such as `disabled:*`, `focus-visible:*` and `aria-invalid:*` stay in `class`, without a new input-specific class prop.
Classes are not inspected, forwarded to both elements or automatically split. `style`, `id`, `name`, HTML, ARIA and
Stimulus attributes continue to target the native input, not the root; existing controller targets remain on the control.
Review direct-child selectors and peer relationships that assumed the input itself was the component root.

`hidden`, checkbox/radio, range, color, file and button-like types remain unwrapped; `class` targets their native input,
while `wrapper-class` and `clearable` have no effect. This change does not redesign Textarea, File or Input OTP.

`type="search"` now enables the package's keyboard-accessible clear button by default. Keep the native browser UI instead
with `:clearable="false"`; the text-control root remains stable. `auto-submit` is still opt-in. With auto-submit enabled,
custom clearing submits immediately and cancels pending typing debounce. The native search cancel button is suppressed
only while the nonempty input is enhanced; it remains usable before JavaScript loads and returns after disconnect.
Escape on an enhanced nonempty search input now emits the same immediate clear event and consumes that keypress;
Escape on an empty input remains available to its parent. Existing Escape handlers that prevent the default or stop
propagation, including Multi Select's popup handler, keep their priority. The Multi Select popup search uses the same
clear-button composition.

Rebuild application CSS after upgrading. `input-wrapper` is now structural: remove preset rules that supplied its
conditional display/positioning and inherit these mechanics from the current foundation. Keep visual input and clear
button styling in the preset. Regenerate selective bundles; application-owned preset clones must be reviewed manually.
Review view forks against the new Input/Multi Select markup and update published `clear_input_controller.js` copies for
delegated, reconnect-safe listeners and immutable-input handling.

### Package views are no longer publishable

The `hotwire-views` publish tag has been removed. Publishing by provider or through `vendor:publish --all` no longer
copies package component views and icons into `resources/views/vendor/hotwire`. Package-managed components continue to
render directly from the package, and existing conventional Laravel overrides in that directory continue to take
precedence for compatibility.

Those existing files are soft forks: only their Blade layer belongs to the application, while their PHP classes,
controllers, shared helpers, semantic slots and preset CSS continue to follow the installed package. Run
`php artisan hotwire:check --no-interaction` before upgrading. It classifies each file as an identical shadow, a modified
soft fork or an orphaned override in a separate informational section. Identical and orphaned files are excluded from
application usage discovery; modified soft forks remain in the scan so their frontend requirements are still checked.

Delete identical shadows to resume package-managed template updates. Review modified and orphaned overrides against the
installed package and keep only intentional forks. `hotwire:check --fix` preserves every file under the legacy override
directory byte for byte; it never migrates or overwrites application markup automatically.

### Reveal indexes are structural

Reveal no longer exposes or consumes the generic `revealCounter` Blade context. Application subcomponents that used
`@aware(['revealCounter' => null])` must remove that context, direct `$revealCounter?->index` reads, and
`$revealCounter->index++` mutations. Opt into server indexing by emitting the structural item contract instead:

```blade
<div data-slot="reveal-item" data-reveal-item>
    {{ $slot }}
</div>
```

`<hw:reveal>` and `<hw:sidebar reveal>` now assign missing indexes from the rendered HTML structure. The nearest
`data-controller~="reveal"` root owns each item, nested roots maintain independent sequences, and every raw
`data-reveal-item` participates in document order. An inline `--reveal-index` remains authoritative and is never
replaced. `data-reveal-owner` is no longer emitted or read; remove application selectors or integrations that depend on
it.

A manually mounted `data-controller="reveal"` outside a package root still uses runtime indexing. A manual root nested
inside a package root and a package root created by a Blade wrapper can now receive deterministic server indexes because
the resolver runs after slot rendering. Reveal's public props also remain isolated from generic Blade component data, so
intermediate components cannot shadow its configuration.

### Frame-backed overlays now create concrete instances

Modal, Sheet and Drawer hosts are reusable: a link targeting their canonical Frame opens a generated instance, while
unqualified links/forms inside it reuse that instance. Keep `frame="modal"` (or the other canonical host) in
`frame-or-page` views; the package emits the matching concrete Frame from validated request context.

Do not compare every overlay request to the literal `modal` id or close it with `update('modal')`. For a route whose
Frame presentation is an overlay, use `closeOverlay($request->overlayOrigin())`; for reusable static markup, pass its
root id explicitly. Empty updates/replacements still work when targeting the requesting primary Frame rather than the
canonical host. See [overlay responses](./recipes/overlay-responses.md) for conditional opening and contextual returns.

Replace manual host-header fallbacks used for rendering with `request()->wasFromOverlay(host: 'modal')` (or your
custom canonical host id); the argument matches a host, not a family. See
[overlay detection](./recipes/overlay-responses.md#detect-an-overlay-for-rendering) for the full contract.

Native `refresh` is no longer intercepted as an implicit close. An ignored refresh preserves the stack; an accepted page
refresh may discard it. Prefer targeted updates plus explicit closing to retain parent drafts.

### Modal Auto Close removed

The `modal-auto-close` controller has been removed. Replace marker appends with the common close action:

```php
// Reusable static markup: pass the overlay root id, not its inner Frame id.
return turbo_stream()->closeOverlay('edit-post');

// Frame-backed opening: close only the instance that submitted the request.
return turbo_stream()->closeOverlay($request->overlayOrigin());
```

Guard a nullable `overlayOrigin()` when the same action also serves ordinary page requests. Remove marker elements and
any published `modal_auto_close_controller.js` from the application, then rebuild assets. The package does not remove
application-owned published files automatically. Modal, Sheet and Drawer all use the same explicit close action.

### Use the public overlay response and return API

`request()->overlayOrigin()` now returns `null` for page and ordinary Frame requests without overlay headers. Check for
`null` before calling `closeOverlay()` or `returnFromOverlay()`; inconsistent overlay headers still throw. Neither
method falls back to a default host or the top overlay.

`response()->modal()/sheet()/drawer()->open(...)` no longer accepts `host:` or automatically captures the requesting
overlay as its parent. Pass `origin: $request->overlayOrigin()` when opening a child; omit it for an independent
top-level opening, including when closing the requesting overlay in the same response. Stream openings require exactly
one declared host of that family, with any Frame id. Use a Frame link to its id to select among multiple hosts of the
same family.

Replace raw overlay return actions and attributes with `returnFromOverlay($origin, $content)`,
`<hw:button overlay-return="customer" ...>` and `<hw:overlay-return name="customer">...</hw:overlay-return>`.
The return replaces the wrapper's **contents**, so migrate options-only fragments to the complete field, including its
`<select>`, labels and errors as needed. Keep the wrapper out of the returned fragment. Rich or contextual fields can
return a chosen application fragment or a native Turbo Frame; there is no package-managed return renderer.

Button and FrameOrPage infer the presentation family from Frame ids `modal`, `sheet` and `drawer`. Keep an explicit
`overlay` naming the receiving family when adding `overlay-side` or `overlay-size` to a custom Frame id. See
[Overlay Return](./components/overlay-return.md) and [overlay responses](./recipes/overlay-responses.md) for examples.

### Selective preset command renamed

`hotwire:styles` has been removed. Replace every invocation with `hotwire:bundle-preset`; its selection, preset, output
and overwrite options keep the same behavior.

Generated bundles now carry `hotwire-preset-bundle-plan` metadata. The new command deliberately does not recognize the
old marker, even with `--force`. Delete each previously generated selective bundle and recreate it with its original
selection:

```bash
rm resources/css/hotwire.css
php artisan hotwire:bundle-preset --preset=nova --components=button,input
```

Update CI scripts, deployment commands and internal developer documentation at the same time. Application-owned presets
created by `hotwire:make-preset` are unaffected.

### Selective bundle plans are component-only

New `hotwire:bundle-preset` outputs use plan schema v2. The plan records only `preset`, `components`, the effective
`modules` and a normalized artifact `hash`; controllers no longer select package visual modules or enter generated plans.
After upgrading, replay a bundle's recorded component selection without reconstructing its original command:

```bash
php artisan hotwire:bundle-preset --from=resources/css/hotwire.css --force
```

Existing v1 plans remain readable and can be migrated by that command, but `hotwire:check --fix` does not rewrite them
automatically because they have no hash proving the application left the generated bytes untouched. V2 package drift is
auto-fixable while its hash remains valid. External edits are preserved and shown as a diff; move intended custom CSS to
a separate application stylesheet before regenerating. Invalid plans and removed presets require manual recreation.

### End of automatic lazy-loader v1 migration

The generated loader requires `@emaia/stimulus-lazy-loader` **2.0.0 or later**; new installs declare `^2.0.0`.
Automatic migration of v1 dependencies and inference of old loader selections have been removed. This is a breaking
tooling change for the next **pre-1.0 minor**, not a patch; an equivalent removal after 1.0 would require a major release.

- `hotwire:check`, including `--fix`, fails when a generated loader's dependency is missing or its declared semver
  constraint is incompatible. It also fails when `package.json` is missing or invalid. It does not add or upgrade the
  loader dependency, and the failure occurs before applying fixes. A missing manifest is diagnosed separately: create
  `package.json` and install the loader dependency. Invalid JSON requires repairing the existing manifest.
- `hotwire:install` adds the dependency when absent, but refuses an incompatible existing constraint before writing
  scaffolding or dependencies. It now also fails before writing files when the application's `package.json` contains
  invalid JSON; earlier versions silently skipped dependency changes and continued scaffolding. An absent application
  manifest still produces a warning and allows scaffolding. For `--core-only` and `--with-deps`, the automatic post-install
  check is deferred until that manifest exists; create it and re-run the installer with the same selection. This does
  not change the standalone check's failure for missing manifests. `--only=css` does not validate the JavaScript manifest
  or dependencies; combining it with `--fix` now fails before writing files instead of accepting an ineffective flag.
- Loader metadata schema **3** is the only supported format, both for reading and writing. Metadata was first shipped
  with schema 3 in **0.67.0**; schemas 1 and 2 were never emitted by a released package and have no compatibility window.
  Schema numbers are independent of the npm package version.
- Generated stubs without metadata or with malformed/unsupported metadata are no longer inferred from
  JavaScript globs. `--fix` fails with recovery instructions rather than guessing which controllers to include.

To upgrade an existing application:

1. Set `@emaia/stimulus-lazy-loader` to `^2.0.0` in its existing `dependencies` or `devDependencies` section, or retain a
   compatible newer constraint. Run your package manager's install command to update the lockfile and installed package.
   Workspace, link, file and dist-tag references remain application-managed: the check preserves them and does not verify
   their resolved runtime version.
2. For a generated stub with unsupported metadata, re-run `php artisan hotwire:install --only=js --skip-install` with
   the intended dependency selection: `--core-only`, `--with-deps=chart,carousel` (replace with your actual selection), or
   neither flag to include all package controllers. Review `controllers.preload` and `controllers.eager` in
   `config/hotwire.php` first. The command rebuilds the plan from these inputs; it does not recover the old selection.
3. Run your package manager's install command again if regeneration added controller dependencies, rebuild Vite assets,
   and run `php artisan hotwire:check --no-interaction`.

Hand-written loader files remain application-owned. Update their dependency and registry manually; use `--force` only
when intentionally replacing customized scaffolding. Lazy, preload and eager behavior is unchanged.

### Form-scoped field ids

`<hw:form>` now resolves a deterministic id — explicit string, model, or automatic `hw-form-<scope>-<n>` — and renders
it on the `<form>` element. Field-aware controls, `field.label`, `field.error` and selection groups inside the form
derive their ids from that scope: `<hw:field name="title">` inside a form now emits `hw-form-page-1-title` (or
`{form-id}-title` with an explicit id) instead of the bare `title`. Duplicate names inside one form receive numeric
suffixes (`...-title-2`), keeping every id unique across the document. Inside a single `<hw:field>`, labels,
`aria-describedby` and error nodes stay paired with their control; loose label/control/error components with a repeated
name in one form receive unique ids but should prefer a `<hw:field>` wrapper or explicit ids.

Fields rendered outside an `<hw:form>` keep their name-derived ids unchanged. Update application CSS, JavaScript and
browser tests that target name-derived ids inside package forms (`#title` becomes a scoped id). Give a form an explicit
`id` when external code addresses it, when its fields appear in a collection whose order can change, or when the form is
rendered standalone by a Turbo Frame or Stream — the automatic id is positional and its scope changes between page and
frame renders, moving every field id along with it. See
[Stable component ids](recipes/stable-component-ids.md).

### Video Embed owns direct video URLs

The `oembed` controller remains available for editor-generated HTML, but its structural slots no longer select package
visual styling. For a known URL stored by the application, use the server-rendered component:

```blade
<hw:video-embed
    :url="$page->hero_video_url"
    title="Product walkthrough"
    loading="eager"
    privacy
/>
```

The component renders its iframe or fallback link entirely on the server. It is intended for direct application fields,
not as a wrapper around rich text HTML. Use `ratio` for responsive geometry, `loading="eager"` for hero media and
`privacy` to use YouTube's no-cookie host.

Editor-generated HTML remains a zero-template controller use case. Mount `data-controller="oembed"` around the full
document and it will convert every `<oembed>` directly. The existing `oembed`, `oembed-frame` and `oembed-link` slots
remain as application styling hooks, but no longer select a package visual module. See the
[controller contract](controllers/oembed.md#usage) and regenerate selective bundles with the `video-embed` component
when package styling is wanted for direct URLs.

## 0.78.0

These changes apply when upgrading from **0.77.0** to **0.78.0**. The
[0.77.0 and earlier](#0770-and-earlier) section contains previously shipped migrations, not additional changes in this
release.

### Upgrade an existing application

1. Keep the public `presets/nova.css` import when using Nova, or switch to `presets/bloom.css` to adopt Bloom. Enable
   exactly one preset per CSS entrypoint and rebuild the application's assets.
2. For an application-owned preset or clone, adopt the foundation facade, new visual slots, Sidebar geometry and
   nearest-theme rules described below. Generate a fresh clone under a temporary name for comparison; do not overwrite
   a maintained preset with `--force` unless replacing its customizations is intentional.
3. Regenerate selective bundles with their original `hotwire:bundle-preset` selection and `--force`. Include dynamically
   rendered Tooltip/Toaster content explicitly when static view scanning cannot discover it.
4. Review published component views and controllers together. Merge the updated icon parts and Tooltip/Toaster
   templates into customized views, and reconcile published controllers with the corresponding package versions.
   Run `php artisan hotwire:check --no-interaction` to detect drift and validate imported application presets; use
   `--preset=brand` for a maintained preset that is not imported yet.
5. Run the production build and exercise the affected components in the application. Check local themes and direction
   on portaled content, then perform a full page reload to replace any Turbo-permanent Toaster blueprint.

### Sidebar composition has explicit limits

A complete Sidebar inside another Sidebar's surface is no longer a supported composition. Earlier guidance and
icon-mode CSS attempted to isolate nested providers inside the navigation surface; that recursive styling support has
been removed before 1.0. Adding another `sidebar.provider` inside the surface does not restore it.

Replace recursive Sidebars with `sidebar.menu-sub` for hierarchical navigation or [Side Panel](components/side-panel.md)
for contextual navigation and tools. Independent providers in the main content area remain supported, with their
controller, Blade context and Turbo identity boundaries preserved. Use distinct cookie names for separate providers.

Maintained presets and published views should follow the [supported Sidebar composition](components/sidebar.md#supported-composition)
instead of relying on the old Sidebar-specific `@scope` boundaries. Gap and container geometry still uses the common
direct-child anatomy and remains overridable. This change does not remove nesting support from Side Panel or from
overlay components generally.

### Shared foundations use one public facade

Official presets, generated selective bundles and application preset scaffolds now import
`resources/css/foundation.css`. This facade keeps `tokens.css`, `custom-variants.css` and `structural.css` live and in
canonical order without exposing that internal topology to application CSS.

Maintained application presets must replace the old three imports with one import at the same cascade position:

```css
@import "../../../vendor/emaia/laravel-hotwire/resources/css/foundation.css";
```

Remove the direct imports of `tokens.css`, `custom-variants.css` and `structural.css`; the pre-1.0 contract does not keep
both forms canonical. `hotwire:check --preset=brand` validates only the new facade contract. Keep the facade before all
application-owned visual imports and rules.

Official presets may now declare private preset-base sources before selectable modules. Clones copy and flatten those
defaults as application-owned CSS, while their `foundation.css` import remains live. Review preset-base changes on future
package upgrades just as you review copied module changes.

### Textarea counter uses a collision-free named slot

The Textarea counter example now uses `<x-slot:counter-slot>` instead of `<x-slot:counter>`. The old name shadows the
integer `counter` prop in Blade, which can serialize slot markup into `maxlength` and make the browser expose
`maxLength === -1`. Replace the old named slot directly; this pre-1.0 correction deliberately has no compatibility
alias. The internal Blade variable remains `$counterSlot`. The corrected named slot also requires the `counter` prop;
omitting it now raises an exception instead of silently discarding the slot content.

Default and customized counters now share the package-owned `data-slot="textarea-counter"` wrapper. Add that visual
slot to maintained application presets; `hotwire:check` reports it when missing. Presets cloned or scaffolded after this
change include the new hook automatically. The wrapper remains a `<small>`, so customized slot content must be phrasing
content. Named-slot attributes are merged onto that element when per-instance classes or attributes are needed.

### Side Panel and Read More expose motion timing

Side Panel and Read More now read transition duration and easing from public custom properties on their visual roots.
Nova keeps the existing `200ms`, `150ms`, and `500ms` durations and applies its shared `ease-in-out` curve. Application
presets can set `--side-panel-motion-duration`,
`--side-panel-content-motion-duration`, `--side-panel-motion-easing`, `--read-more-motion-duration`, and
`--read-more-motion-easing` without overriding the structural transition rules or using `!important`.

Read More also derives its stalled-transition watchdog from the browser's computed remaining transition time instead of a
fixed `750ms`. Durations above that old limit no longer release clipping early, while zero-duration and reduced-motion
transitions still settle immediately. The emergency watchdog remains capped at `30s`. Presets must continue animating the
structural `max-block-size` property; changing the property itself prevents the controller from observing the intended
clamp transition.

### Application presets have a public validation workflow

`hotwire:check` now validates application presets imported from `resources/css/presets`. Use
`hotwire:check --preset=brand --no-interaction` to validate an unimported preset explicitly. A complete preset fails
when the package foundation facade is missing, duplicated or after visual CSS, when local imports are broken, or when
registry visual slots or required preset custom properties are missing or misspelled. The check does not require Nova's
selectors or lexical axis vocabulary.

After upgrading, add newly declared visual slots and adopt foundation facade changes before expecting a maintained
application preset to pass. Run the application's production build separately because static validation does not compile
Tailwind utilities or certify browser behavior. Generated `hotwire:bundle-preset` bundles continue to use their recorded
selective plan and may omit unrelated components intentionally.

Selectors whose subject is a pseudo-element no longer satisfy visual-slot coverage or required preset properties. A rule
such as `[data-slot="alert"]::before` styles the generated pseudo-element, not the Alert element itself. Maintained presets
that previously relied on such a rule must add a declaration-bearing rule for the slotted element; the pseudo-element can
remain as a separate decorative rule. When invalid CSS prevents the check from proving a required property, the check now
warns instead of silently skipping that contract. The same warning-only behavior applies when invalid CSS prevents the
check from proving visual-slot coverage. Warnings do not make `hotwire:check` fail, so a preset whose only missing contract
is hidden inside an unparseable rule can now exit successfully instead of failing CI. Fix the invalid CSS rather than
depending on that relaxed exit status; CI that treats incomplete analysis as fatal must promote the reported warning in
its own policy.

### Blank preset scaffolds are registry-derived

`hotwire:make-preset brand` now emits one base rule per visual slot from the package registry. Rules are empty unless
shared structural geometry requires a neutral custom property, such as Sidebar's zero floating inset and edge. It no
longer copies Nova's compound selectors, state rules or at-rules into a blank preset. This keeps the starting point
neutral as additional official presets adopt different valid selector organizations.

Nova and Bloom now set `--sidebar-floating-edge: 0px` instead of `2px`. Their floating Sidebar treatment uses a ring and
shadow, which do not contribute to layout width; the old value made the collapsed floating/inset container 2px wider than
its rendered box treatment. Maintained presets with two physical 1px inline borders should keep `2px`; presets using only
rings or shadows should use `0px`.

Use `hotwire:make-preset brand --from=nova` when Nova's complete current selector structure is the intended starting
point. Existing application presets are unchanged. Scaffolds and clones are application-owned snapshots: only their
live package `foundation.css` import updates automatically; copied preset-base and visual rules require
manual adoption. Review upgrade notes and merge relevant changes manually. Running the command with `--force` replaces
the target file and any customizations in it; it does not merge package changes into the existing CSS. See
[Maintain an application preset](presets.md#maintain-an-application-preset) for the compatibility checklist.

### Toaster cards move to an internal Blade template

`<hw:toaster>` now renders one internal card blueprint inside its viewport. The manager clones that source instead of
generating card anatomy in JavaScript. Component props, flash keys, `<hw:toast>`, Turbo Stream and redirect macros, and
the `window.toaster` methods remain unchanged.

An empty `<div data-controller="toaster"></div>` is no longer valid raw-controller markup. Use `<hw:toaster>` so the
required package template is present. If the Toaster view was published and customized, republish it or merge the new
internal `<template data-toaster-target="template">` anatomy into the override; there is deliberately no generated
fallback for an old or incomplete view.

The template lives inside the `data-turbo-permanent` viewport, while a flash trigger remains its sibling. Turbo Drive
therefore keeps the active blueprint during navigation. After deploying a package version that changes this internal
template, perform a full page reload rather than expecting Turbo to replace the permanent subtree in place.

### Tooltip content moves to an authored source template

The Tooltip controller no longer accepts `data-tooltip-content-value` or generates its surface and arrow in JavaScript.
Raw controller usage must place one root inside a local template target. This standalone form is application-styled and
does not select the package Tooltip visual module:

```blade
<button data-controller="tooltip">
    Save
    <template data-tooltip-target="template">
        <div class="app-tooltip">Save changes</div>
    </template>
</button>
```

Use `<hw:tooltip>Save changes</hw:tooltip>` instead of the manual template when package component slots and preset styles
are wanted. An application-owned arrow is optional and can be marked with `data-tooltip-arrow`.

Content passed to Button and Color Scheme Toggle through their `tooltip` prop remains supported and is now escaped text
rendered through that source. Use explicit Blade composition for rich content instead of placing HTML in an attribute.

For collapsed Sidebar rails, replace the manual controller, content value, side and condition attributes with the Menu
Button integration:

```blade
<hw:sidebar.menu-button tooltip="Dashboard">...</hw:sidebar.menu-button>
```

It defaults to the right side and only enables the Tooltip while the desktop icon rail is collapsed and the mobile
Sidebar is closed. Set `tooltip-side="left"` for a right-hand Sidebar. Set `tooltip-enabled-when` to a custom selector,
or to an empty string when the Tooltip should remain enabled while the Sidebar is expanded.

### Alert, Item and Dropdown own their icon roles

Alert icon layout now uses the explicit `alert.icon` part. Wrap packaged or third-party icons instead of placing an
`icon` slot directly under the Alert:

```blade
<hw:alert.icon>
    <x-lucide-info aria-hidden="true" />
</hw:alert.icon>
```

`item.media variant="icon"` now sizes a direct SVG child without requiring `data-slot="icon"` or a size class. Remove
that manual package hook; wrapped graphics remain application-owned compositions.

Dropdown disclosure indicators can now use `dropdown.trigger-icon`. Replace a manual
`data-slot="dropdown-trigger-icon"` on the graphic with the wrapper when using Blade composition. The low-level slot
remains available for raw controller markup, and unrelated trigger icons do not rotate.

### Preset dark surfaces follow the nearest theme

Nova's dark-specific surface and state rules now stop at an explicit light theme boundary. Bloom uses the same policy.
Semantic tokens and native `color-scheme` already followed the nearest theme in 0.77.0; this release extends that behavior
to the presets' dark-tuned surfaces. A nested `[data-theme="light"]` island inside a dark page therefore paints complete
light surfaces, while another nested `[data-theme="dark"]` island restores the dark treatment.

Application-authored `dark:` utilities, including those copied into an application-owned Nova clone, keep Tailwind's
ancestor-matching behavior and cross nested light boundaries. To adopt nearest-theme behavior, move each dark adjustment
out of its style rule and into a top-level scope inside the same layer:

```css
@scope ([data-theme="dark"]) to ([data-theme="light"]) {
    :where(:scope, :scope *)[data-slot="button"][data-variant="outline"] {
        @apply border-input bg-input/30 hover:bg-input/50;
    }
}
```

The `:scope` branch includes a component that carries `data-theme="dark"` itself; `:scope *` covers its descendants.
Keep the `@scope` outside style rules because `@apply` cannot emit a working scoped at-rule from a variant. See the
[browser requirements](theming.md#colour-space) before adopting these rules in a maintained preset.

This does not carry a trigger's theme or direction into content portaled elsewhere in the document. Put an explicit
`data-theme` or `dir` on authored Tooltip content when it must preserve a local context, and choose the Toaster viewport's
theme and direction at its own location.

## 0.77.0 and earlier

The migrations below were already present in 0.77.0 and span several earlier releases. Applications upgrading from
0.77.0 do not need to repeat them. If upgrading from an older version, consult that version's release notes to determine
which steps apply.

### Breadcrumb validates its item descriptors

`<hw:breadcrumb>` now validates the `items` descriptors it is given, instead of coercing them and rendering an
incomplete trail. Input that previously produced silently wrong markup raises an `InvalidArgumentException`:

- a missing `label` on a non-ellipsis item, which used to render an anchor with no accessible name;
- an `href` that is not a string, `Stringable` or `null`. A non-string value used to be discarded, turning the link into
  a second current page;
- a `type` other than `item` or `ellipsis`, which used to fall through and render as a regular item;
- a non-boolean `current`;
- an unsupported descriptor key, including typos in optional keys;
- `href`, `current` or `frame` on an ellipsis descriptor, where those fields have no effect;
- a `frame` value outside the types accepted by `FrameTarget`;
- a non-final item without `href` unless it is explicitly current;
- more than one item resolving to the current page. An item resolves to the current page when it sets `current` or has
  no `href` in the final position, and a trail has only one. Give the intermediate items an `href` or compose the trail
  manually.

`label` and `href` now accept `Stringable` in addition to their previous types, matching manual composition.

Passing `items` together with slot composition now raises an exception as well; it previously discarded the composed
trail without warning. Use one or the other.

The `items` prop is no longer nullable — it defaults to `[]`. Replace `:items="null"` with `:items="[]"` or omit the
prop. The `hasItems()` method was removed from the component class.

### Rich Text requires Tiptap 3

The Rich Text controller now uses Tiptap `3.31.3`. Update every `@tiptap/*` dependency in the
application to the same exact release; Tiptap v3 packages declare exact peer versions and must not
be mixed with v2 packages. The package defaults now require `@tiptap/pm` directly and import
`Placeholder` from `@tiptap/extensions`, replacing the deprecated
`@tiptap/extension-placeholder` package.

```bash
bun remove @tiptap/extension-placeholder
bun add @tiptap/core@3.31.3 @tiptap/pm@3.31.3 @tiptap/starter-kit@3.31.3 \
    @tiptap/extensions@3.31.3 @tiptap/extension-link@3.31.3 @tiptap/extension-underline@3.31.3
```

Custom Rich Text controllers must migrate their extensions to compatible v3 releases. Import
`Placeholder` from `@tiptap/extensions`; use consolidated v3 kits such as `TableKit` from
`@tiptap/extension-table`; and keep optional extensions such as Image on the same exact release. The
default package stack disables StarterKit's bundled Link and Underline plus the new ListKeymap and
TrailingNode extensions, preserving the previous editing and serialization behavior.

### Package components resolve without the container

Package component classes are now instantiated directly during Blade rendering whenever every required constructor
parameter is present in the component data. PHP applies omitted constructor defaults normally. Application resolvers
installed through `Component::resolveComponentsUsing()` are still honored, while variadic components and components
with missing required data continue through Laravel's normal resolution path.

Container and contextual bindings targeting package component classes therefore participate only when required
constructor data must be resolved by the container. Pass supported Blade props or compose an application component
when customization is needed.

### Nova has a more compact visual treatment

Nova now uses a more compact density and surface treatment for Accordion, Breadcrumb, text controls, Input Group, Field
cards, Toggle, Tabs, floating panels, Modal, Alert Dialog, Slider and Sidebar. Controls generally use `rounded-lg`,
tighter spacing and transparent light surfaces; floating panels use compact ring surfaces; Modal gains an inset muted
footer; Alert Dialog no longer expands to `lg:max-w-lg`; and Slider's unfilled track uses `--muted`.

Overlay backdrops now consume the semantic `--backdrop` token, which defaults to `oklch(0 0 0 / 10%)` in both themes.
Override it after the preset import to change backdrop color or opacity without replacing component selectors.

Aspect Ratio, Sticky positioning, Reveal fallback keyframes and top-layer resets moved from Nova into `structural.css`.
Custom presets therefore inherit those mechanics automatically and can redefine the Reveal keyframe names inside their
own `components` layer.

### Semantic tokens enforce readable contrast and nested color schemes

The default light `--muted-foreground` is now `oklch(0.54 0 0)`. The light and dark
`--destructive-foreground` values are now `oklch(0.985 0 0)` and `oklch(0.205 0 0)`. These foreground-only changes
bring every packaged semantic text/background pair to at least `4.50:1` while preserving the existing surfaces.

`tokens.css` now advertises `color-scheme: light` at the unthemed `:root` and applies the matching browser scheme in
explicit `[data-theme="light"]` and `[data-theme="dark"]` scopes. This keeps native controls aligned with the default
light palette even when the operating system prefers dark, while still letting nested theme islands own their native
chrome. If a cloned preset still imports `input-date-theme.css`, remove that import and file; its Date-specific dark
scheme override is now redundant.

Generated preset scaffolds now use `:where(:root:not([data-theme="dark"])), [data-theme="light"]` for light colour
overrides, matching the package's own guard so an application override still outranks the scaffold. Adopt the guard in
existing application overrides too — write `:root:not([data-theme="dark"])` there, without `:where()`, since a bare
`:root` rule after the preset also matches `<html data-theme="dark">` and can override dark values through source order.
Bare `:root` remains appropriate for theme-independent values such as `--radius`.

The package light token block is guarded as well, without increasing its specificity. In 0.77.0, semantic tokens and
`color-scheme` follow the nearest explicit theme scope, but Nova's `dark:` surface rules still match any dark ancestor.
See [Preset dark surfaces follow the nearest theme](#preset-dark-surfaces-follow-the-nearest-theme) for the subsequent
preset migration.

The 11 packaged semantic foreground/background pairs are verified from rendered browser colours at `4.50:1` or higher.
`hotwire:check` does not parse or restrict application colour syntax; contrast after custom overrides remains an
application-level browser testing concern. See [Theming](theming.md#semantic-contrast) for the complete contract.

### Custom controls preserve state in forced colors and print

Checkbox, Radio and Switch now restore their native browser appearance in forced-colors mode and print, preserving
checked, indeterminate, focus and disabled states when custom backgrounds and masks are unavailable. A Switch therefore
appears as a native checkbox in those alternate media instead of retaining its preset track and thumb. Slider keeps its
system-color treatment in forced colors and returns to native print rendering; Multi Select and Progress gain
background-independent state marks.

Custom presets inherit this baseline from `structural.css`. To refine it, add later rules to
`@layer hotwire-accessibility`; no `!important` declaration is required. The package does not impose page-level print
layout decisions such as hiding navigation or expanding disclosures.

### Automatic component ids are stable across morphs

Components no longer use `uniqid()` for automatic DOM ids. Anonymous ids now use a deterministic sequence scoped to
the full page or requested Turbo Frame. Rendering the same structure from the same response root preserves node identity
during a Turbo morph. Explicit ids and form-control ids derived from `name` are unchanged.

Alert Dialog, Accordion, Carousel, Drawer, Dropdown, File Upload, Hover Card, Modal, Multi Select, Popover, Read More,
Rich Text, Sheet, and Tabs now also accept a model through `id`. Use `:id="$record"` for components in reordered
collections, eager frames refreshed separately, or fragments rendered by another request. The persisted model is
resolved with the `dom_id()` naming convention and a component-specific prefix. See
[Stable component ids](./recipes/stable-component-ids.md) for the decision guide.

Toggle hidden inputs now derive their id from `name` instead of `uniqid()`. Scalar names use a URL-encoded
`toggle-field-` namespace; array names use `toggle-array-`, a name-length boundary, and a URL-encoded value. For example,
`name="filters[]" value="featured"` produces `toggle-array-7-filters-featured-input`. Update selectors or tests that
inspected this internal hidden input id.

### Overlay ARIA attributes move to the dialog surface

`aria-label`, `aria-labelledby`, `aria-description`, and `aria-describedby` set on `<hw:modal>`, `<hw:sheet>`, or
`<hw:drawer>` are now rendered on the internal element with `role="dialog"` instead of the component root. Keep declaring
these attributes on the root component; only their rendered location changes. This lets authored accessible text apply to
both explicit content and automatically generated Turbo Frame hosts.

Update CSS selectors, browser queries, and tests that expected these attributes on `data-slot="modal"`,
`data-slot="sheet"`, or `data-slot="drawer"`:

```css
/* before */
[data-slot="modal"][aria-labelledby] { /* ... */ }

/* after */
[data-slot="modal-overlay"][aria-labelledby] { /* ... */ }
```

The equivalent semantic surfaces are `sheet-overlay` and `drawer-overlay`. Prefer selecting the dialog role or these
overlay slots when inspecting accessible-name attributes.

### Overlay initial focus is explicit

Modal, Drawer, Sheet, and Alert Dialog now accept `initial-focus="auto|dialog|first-focusable|none"`. Their default
`auto` strategy honors an eligible `[autofocus]` element first. Modal, Drawer, and Sheet then focus their semantic dialog
surface; Alert Dialog focuses Cancel so the safer action remains selected. Focus is applied once per opening and is not
reapplied by Turbo Frame updates, morph reconnects, or resuming a parent overlay after a nested overlay closes.

Previously these overlays focused the first focusable element by default. Set `initial-focus="first-focusable"` to retain
that behavior. Use `dialog` to focus the semantic surface without honoring `[autofocus]`, or `none` to avoid moving focus
when the overlay opens; focus trapping still moves the first subsequent `Tab` or `Shift+Tab` into the overlay. Invalid
values fall back to `auto`.

### Alert Dialog uses the alertdialog role

`<hw:alert-dialog>` now renders `role="alertdialog"` instead of `role="dialog"`, matching its interruptive confirmation
semantics. Update application CSS, browser tests, and query helpers that selected Alert Dialog through
`[role="dialog"]`:

```css
/* before */
[role="dialog"] { /* shared overlay styles */ }

/* after */
:is([role="dialog"], [role="alertdialog"]) { /* shared overlay styles */ }
```

Use `[role="alertdialog"]` when a selector should match confirmation dialogs only.

### The toaster reads the session flash

`<hw:toaster />` now renders the flashed message itself, so the standalone `<hw:toast />` is no longer needed in a
layout:

```blade
{{-- before --}}
<hw:toaster position="top-center" />
<hw:toast />

{{-- after --}}
<hw:toaster position="top-center" />
```

**Layouts carrying both tags need no action.** The flashed message is claimed once per request, so whichever of the
two renders first fires it and the other stays silent — the toast is not doubled. Delete `<hw:toast />` when
convenient.

**Layouts carrying only `<hw:toaster />` gain toasts they did not have.** The viewport claims six session keys —
`toast`, `success`, `error`, `errors`, `warning` and `info`. If your app flashes any of them and renders that feedback
inline — an alert partial, `@error` under a field, a banner keyed on `warning` or `info` — those messages now *also*
appear as toasts. Opt out and nothing changes:

```blade
<hw:toaster :flash="false" />
```

Two behaviours do change:

- An empty message renders nothing instead of an empty card. This covers `redirect()->withErrors([])`, which leaves
  `errors` in the session with no message in it, and an explicit empty string — `<hw:toast message="" />` or
  `turbo_stream()->toast('success', $request->input('message', ''))` — which the docs already described as absent but
  which used to render a toast with no text. An empty message now falls back to the session, like an omitted one.
- Only one of the viewport and a standalone `<hw:toast />` fires per request. If you were deliberately rendering the
  same flashed message twice, pass it explicitly to the second tag.

A redirect can now carry the same arguments as a stream:

```php
// both branches read alike
return turbo_stream()->update('modal')->toast('success', 'Task updated', 'Your changes are now live.');
return to_route('tasks.show', $task)->toast('success', 'Task updated', 'Your changes are now live.');
```

The macro flashes a `toast` key holding `type`, `message`, `description` and `position`. The conventional `success`,
`error`, `errors`, `warning` and `info` keys keep working unchanged. If your application already defines a `toast`
macro on `RedirectResponse`, yours wins.

### Field context keys are scoped

Field now exposes its descendant context through family-specific component-data keys so intermediate Blade components
declaring generic `name`, `id`, `errorKey`, or `required` props cannot replace the owning Field's form, validation, or
ARIA identity. Field-aware controls, labels, errors, and selection groups consume the scoped keys. Explicit control
props continue to win; an explicit `:required="false"` now opts a control out of a required Field.

Application subcomponents that consume Field context must update their `@aware` declarations:

| Field context | Before | After |
| --- | --- | --- |
| Name | `@aware(['name' => null])` | `@aware(['fieldName' => null])` |
| Control id | `@aware(['id' => null])` | `@aware(['fieldId' => null])` |
| Error key | `@aware(['errorKey' => null])` | `@aware(['fieldErrorKey' => null])` |
| Required state | `@aware(['required' => false])` | `@aware(['fieldRequired' => false])` |

The Field root no longer exposes its other props as generic component data either. Their scoped names are `fieldLabel`,
`fieldDescription`, `fieldRequiredLabel`, `fieldError`, `fieldOrientation`, `fieldClass`, `fieldWrapperId`,
`fieldDisabled`, `fieldInvalid`, `fieldSet`, and `fieldLabelId`.

`<hw:field id="...">` now defines the nested control id base and keeps labels, controls, selection items, and errors on
the same ARIA identity. If application code previously used `id` to identify the wrapper `<div>`, replace it with
`wrapper-id`:

```blade
<hw:field name="email" id="email-control" wrapper-id="email-field">
    <hw:input />
</hw:field>
```

A control with an explicit `name` different from the Field name now derives its id from that control name instead of
reusing the Field id. This prevents sibling controls with different names from rendering duplicate ids. Controls that
inherit or repeat the Field name still inherit its id. Labels and errors use the same resolver, keeping explicit names,
`for`, error ids, and `aria-describedby` aligned.

Application components calling `FieldKey::controlId()` directly must rename that call to `FieldKey::resolveId()`; the
argument order is unchanged.

Field now resolves label ownership from the controls and selection groups that render in its slot. A sole selection
group's own `field.label` suppresses the Field's automatic label, and only that group emits the set role and
`aria-labelledby`. Nested groups start a new ownership boundary. Explicit `aria-label` and `aria-labelledby` attributes
remain authoritative. Multiple direct selection groups each reference the same Field label without adding a competing
role to the Field wrapper. A single control keeps `label for`, including controls whose name ends in `[]`.

Fields containing several unrelated controls omit `for` and name their `role="group"` wrapper with the automatic label.
When a selection group supplies its own `aria-label` or `aria-labelledby`, the Field's separate visible text renders as
a styled `<span>` rather than an unassociated `<label>`. An explicit `label-id` remains on that span. Fields with no
registered labelable control also render visual text without guessing a `for` target.

The automatic error now follows a sole registered control or selection group's final name, id, and error key. Fields
with several different child error identities continue to use the Field identity; render explicit errors when each child
needs separate validation output.

Automatic `aria-describedby="{id}-error"` is now limited to controls owned by a Field, where a matching error node can be
rendered. Standalone controls no longer emit a dangling reference; pass `aria-describedby` explicitly when providing a
standalone help or error node. Repeated `<hw:checkbox name="...[]">` controls now append a slug of `value` to generated
ids, matching low-level checkable Input behavior. An explicit checkbox `id` remains unchanged.

For a required Field with one registered control, an explicit `:required="false"` on that control now also removes the
automatic label marker. Multi-control Fields retain the Field-level marker.

Multi Select now registers its visible trigger with Field and blocks its popup search input from taking over the label.
Package overlay roots (Alert Dialog, Drawer, Dropdown, Hover Card, Modal, Popover, and Sheet) block inherited Field name,
id, error key, required state, and both ownership contexts. Nested form controls therefore need their own identity or a
new Field inside the overlay.

Raw HTML and application components cannot participate in this internal registration. If they form a set, declare it
on Field and provide the automatic label id explicitly:

```blade
<hw:field label="Choices" set="radiogroup" label-id="choices-label">
    <input type="radio" name="choice" value="a">
    <input type="radio" name="choice" value="b">
</hw:field>
```

When the visible label already exists elsewhere, `label-id` remains active without the `label` prop and names direct
selection groups or an explicit set through that external element. With `set`, selection-group roots cede their own
generated roles and labels to the Field wrapper.

### Selection group context keys are scoped

Radio Group, Checkbox Group, and Toggle Group now publish root and item data under their own family prefixes. This keeps
items attached to the correct owner through intermediate components and across nested groups. All three disabled keys
now follow the same convention: `radioGroupDisabled`, `checkboxGroupDisabled`, and `toggleGroupDisabled`; the old Toggle
Group `groupDisabled` key has been removed.

Update application subcomponents that consume group context:

| Component family | Before | After |
| --- | --- | --- |
| Radio Group name | `@aware(['name' => null])` | `@aware(['radioGroupName' => null])` |
| Radio Group id | `@aware(['id' => null])` | `@aware(['radioGroupId' => null])` |
| Radio Group error key | `@aware(['errorKey' => null])` | `@aware(['radioGroupErrorKey' => null])` |
| Radio Group selection | `@aware(['selected' => null])` | `@aware(['radioGroupSelected' => null])` |
| Radio Group old input | `@aware(['old' => true])` | `@aware(['radioGroupOld' => true])` |
| Radio Group auto-submit | `@aware(['autoSubmit' => false])` | `@aware(['radioGroupAutoSubmit' => false])` |
| Radio Group auto-submit delay | `@aware(['autoSubmitDelay' => null])` | `@aware(['radioGroupAutoSubmitDelay' => null])` |
| Checkbox Group name | `@aware(['name' => null])` | `@aware(['checkboxGroupName' => null])` |
| Checkbox Group id | `@aware(['id' => null])` | `@aware(['checkboxGroupId' => null])` |
| Checkbox Group error key | `@aware(['errorKey' => null])` | `@aware(['checkboxGroupErrorKey' => null])` |
| Checkbox Group selection | `@aware(['selected' => []])` | `@aware(['checkboxGroupSelected' => []])` |
| Checkbox Group old input | `@aware(['old' => true])` | `@aware(['checkboxGroupOld' => true])` |
| Checkbox Group select all | `@aware(['selectAll' => false])` | `@aware(['checkboxGroupSelectAll' => false])` |
| Checkbox Group auto-submit | `@aware(['autoSubmit' => false])` | `@aware(['checkboxGroupAutoSubmit' => false])` |
| Checkbox Group auto-submit delay | `@aware(['autoSubmitDelay' => null])` | `@aware(['checkboxGroupAutoSubmitDelay' => null])` |
| Toggle Group name | `@aware(['name' => null])` | `@aware(['toggleGroupName' => null])` |
| Toggle Group type | `@aware(['type' => 'multiple'])` | `@aware(['toggleGroupType' => 'multiple'])` |
| Toggle Group selection | `@aware(['selected' => []])` | `@aware(['toggleGroupSelected' => []])` |
| Toggle Group old input | `@aware(['old' => true])` | `@aware(['toggleGroupOld' => true])` |
| Toggle Group id | `@aware(['id' => null])` | `@aware(['toggleGroupId' => null])` |
| Toggle Group error key | `@aware(['errorKey' => null])` | `@aware(['toggleGroupErrorKey' => null])` |
| Toggle Group variant | `@aware(['variant' => 'default'])` | `@aware(['toggleGroupVariant' => 'default'])` |
| Toggle Group size | `@aware(['size' => 'default'])` | `@aware(['toggleGroupSize' => 'default'])` |
| Toggle Group disabled | `@aware(['groupDisabled' => false])` | `@aware(['toggleGroupDisabled' => false])` |

Root and item props that application descendants intentionally consume follow the same prefix pattern, such as
`radioGroupOptions`, `checkboxGroupSelectAllLabel`, `toggleGroupConnected`, `radioGroupItemValue`,
`checkboxGroupItemChecked`, and `toggleGroupItemPressed`.

Radio Group, Checkbox Group, and Toggle Group items now throw when rendered without their owning root. For Turbo Streams,
replace the item's inner content or render the owning group instead of streaming a dependent item alone.

### Floating overlay context keys are scoped

Dropdown, Popover and Hover Card no longer expose root or dependent subcomponent context through generic component-data
keys such as `id`, `open`, `side`, `align`, offsets, strategy, delay values, `motion`, trigger variant props or
`stimulus`. Their trigger and content subcomponents now consume family-specific keys so an unrelated intermediate Blade
component cannot replace the owner overlay's ARIA, state or placement context.

Update application subcomponents that consume the old internal keys:

| Component family | Before | After |
| --- | --- | --- |
| Dropdown id | `@aware(['id' => ''])` | `@aware(['dropdownId' => null])` |
| Dropdown open state | `@aware(['open' => false])` | `@aware(['dropdownOpen' => false])` |
| Dropdown close on select | `@aware(['closeOnSelect' => true])` | `@aware(['dropdownCloseOnSelect' => true])` |
| Dropdown stimulus | `@aware(['stimulus' => null])` | `@aware(['dropdownStimulus' => null])` |
| Dropdown content side | `@aware(['side' => 'bottom'])` | `@aware(['dropdownContentSide' => 'bottom'])` |
| Dropdown content align | `@aware(['align' => 'start'])` | `@aware(['dropdownContentAlign' => 'start'])` |
| Dropdown content side offset | `@aware(['sideOffset' => 4])` | `@aware(['dropdownContentSideOffset' => 4])` |
| Dropdown content align offset | `@aware(['alignOffset' => 0])` | `@aware(['dropdownContentAlignOffset' => 0])` |
| Dropdown content strategy | `@aware(['strategy' => 'absolute'])` | `@aware(['dropdownContentStrategy' => 'absolute'])` |
| Dropdown content flip | `@aware(['flip' => true])` | `@aware(['dropdownContentFlip' => true])` |
| Dropdown content shift | `@aware(['shift' => true])` | `@aware(['dropdownContentShift' => true])` |
| Dropdown content mobile side | `@aware(['mobileSide' => null])` | `@aware(['dropdownContentMobileSide' => null])` |
| Dropdown content mobile align | `@aware(['mobileAlign' => null])` | `@aware(['dropdownContentMobileAlign' => null])` |
| Dropdown content mobile media | `@aware(['mobileMedia' => '(max-width: 767px)'])` | `@aware(['dropdownContentMobileMedia' => '(max-width: 767px)'])` |
| Dropdown content collapsed side | `@aware(['collapsedSide' => null])` | `@aware(['dropdownContentCollapsedSide' => null])` |
| Dropdown content collapsed align | `@aware(['collapsedAlign' => null])` | `@aware(['dropdownContentCollapsedAlign' => null])` |
| Dropdown content collapsed condition | `@aware(['collapsedWhen' => ...])` | `@aware(['dropdownContentCollapsedWhen' => ...])` |
| Dropdown content motion | `@aware(['motion' => 'default'])` | `@aware(['dropdownContentMotion' => 'default'])` |
| Dropdown content width | `@aware(['width' => ''])` | `@aware(['dropdownContentWidth' => ''])` |
| Dropdown content menu class | `@aware(['menuClass' => ''])` | `@aware(['dropdownContentMenuClass' => ''])` |
| Dropdown trigger as child | `@aware(['asChild' => false])` | `@aware(['dropdownTriggerAsChild' => false])` |
| Dropdown item href | `@aware(['href' => null])` | `@aware(['dropdownItemHref' => null])` |
| Dropdown item variant | `@aware(['variant' => 'default'])` | `@aware(['dropdownItemVariant' => 'default'])` |
| Dropdown item disabled | `@aware(['disabled' => false])` | `@aware(['dropdownItemDisabled' => false])` |
| Dropdown item inset | `@aware(['inset' => false])` | `@aware(['dropdownItemInset' => false])` |
| Dropdown item type | `@aware(['type' => 'button'])` | `@aware(['dropdownItemType' => 'button'])` |
| Dropdown item frame | `@aware(['frame' => null])` | `@aware(['dropdownItemFrame' => null])` |
| Dropdown label inset | `@aware(['inset' => false])` | `@aware(['dropdownLabelInset' => false])` |
| Popover id | `@aware(['id' => ''])` | `@aware(['popoverId' => null])` |
| Popover open state | `@aware(['open' => false])` | `@aware(['popoverOpen' => false])` |
| Popover side | `@aware(['side' => 'bottom'])` | `@aware(['popoverSide' => 'bottom'])` |
| Popover align | `@aware(['align' => 'start'])` | `@aware(['popoverAlign' => 'start'])` |
| Popover side offset | `@aware(['sideOffset' => 4])` | `@aware(['popoverSideOffset' => 4])` |
| Popover align offset | `@aware(['alignOffset' => 0])` | `@aware(['popoverAlignOffset' => 0])` |
| Popover strategy | `@aware(['strategy' => 'fixed'])` | `@aware(['popoverStrategy' => 'fixed'])` |
| Popover flip | `@aware(['flip' => true])` | `@aware(['popoverFlip' => true])` |
| Popover shift | `@aware(['shift' => true])` | `@aware(['popoverShift' => true])` |
| Popover stimulus | `@aware(['stimulus' => null])` | `@aware(['popoverStimulus' => null])` |
| Popover content motion | `@aware(['motion' => 'default'])` | `@aware(['popoverContentMotion' => 'default'])` |
| Popover header tag | `@aware(['tag' => 'div'])` | `@aware(['popoverHeaderTag' => 'div'])` |
| Popover header slot name | `@aware(['slotName' => 'popover-header'])` | `@aware(['popoverHeaderSlotName' => 'popover-header'])` |
| Popover title tag | `@aware(['tag' => 'h2'])` | `@aware(['popoverTitleTag' => 'h2'])` |
| Popover title slot name | `@aware(['slotName' => 'popover-title'])` | `@aware(['popoverTitleSlotName' => 'popover-title'])` |
| Popover description tag | `@aware(['tag' => 'p'])` | `@aware(['popoverDescriptionTag' => 'p'])` |
| Popover description slot name | `@aware(['slotName' => 'popover-description'])` | `@aware(['popoverDescriptionSlotName' => 'popover-description'])` |
| Hover Card id | `@aware(['id' => ''])` | `@aware(['hoverCardId' => null])` |
| Hover Card open state | `@aware(['open' => false])` | `@aware(['hoverCardOpen' => false])` |
| Hover Card side | `@aware(['side' => 'bottom'])` | `@aware(['hoverCardSide' => 'bottom'])` |
| Hover Card align | `@aware(['align' => 'start'])` | `@aware(['hoverCardAlign' => 'start'])` |
| Hover Card side offset | `@aware(['sideOffset' => 4])` | `@aware(['hoverCardSideOffset' => 4])` |
| Hover Card align offset | `@aware(['alignOffset' => 0])` | `@aware(['hoverCardAlignOffset' => 0])` |
| Hover Card strategy | `@aware(['strategy' => 'fixed'])` | `@aware(['hoverCardStrategy' => 'fixed'])` |
| Hover Card flip | `@aware(['flip' => true])` | `@aware(['hoverCardFlip' => true])` |
| Hover Card shift | `@aware(['shift' => true])` | `@aware(['hoverCardShift' => true])` |
| Hover Card open delay | `@aware(['openDelay' => 10])` | `@aware(['hoverCardOpenDelay' => 10])` |
| Hover Card close delay | `@aware(['closeDelay' => 100])` | `@aware(['hoverCardCloseDelay' => 100])` |
| Hover Card stimulus | `@aware(['stimulus' => null])` | `@aware(['hoverCardStimulus' => null])` |
| Hover Card trigger element | `@aware(['as' => 'button'])` | `@aware(['hoverCardTriggerAs' => 'button'])` |
| Hover Card trigger variant | `@aware(['variant' => 'link'])` | `@aware(['hoverCardTriggerVariant' => 'link'])` |
| Hover Card trigger size | `@aware(['size' => 'default'])` | `@aware(['hoverCardTriggerSize' => 'default'])` |
| Hover Card trigger type | `@aware(['type' => 'button'])` | `@aware(['hoverCardTriggerType' => 'button'])` |
| Hover Card content motion | `@aware(['motion' => 'default'])` | `@aware(['hoverCardContentMotion' => 'default'])` |

Dropdown, Popover and Hover Card triggers and content now throw when rendered without their owning root. Render the owner
in the same Blade tree so it can supply the scoped ARIA, state and placement context. These subcomponents cannot stand on
their own: the Stimulus controller is mounted on the root element, so a trigger or panel rendered outside it has no
controller to attach to. For Turbo Streams, replace content inside the floating panel or render the owning root instead
of streaming a dependent subcomponent alone.

Floating overlay triggers are stricter than Modal, Sheet and Drawer triggers, which still render standalone. A floating
trigger carries `aria-controls` and `aria-expanded` pointing at one specific panel, and is a Stimulus target of the root
controller, so it is meaningless without its root. A Modal, Sheet or Drawer trigger only carries an optional `frame`,
which can be passed explicitly.

### Modal overlay context keys are scoped

Modal, Sheet and Drawer no longer expose their overlay configuration through generic component-data keys such as `id`,
`size`, `class`, `closeButton`, `fixedTop`, `side`, `direction`, `axis`, `backdrop`, `frame`, `stimulus`, `motion`,
`viewTransition`, `lockScroll`, `closeOnEscape` and `closeOnClickOutside`. Their package subcomponents now consume
family-specific keys so an unrelated intermediate Blade component cannot replace the owner overlay's ARIA, frame,
backdrop, motion or placement context.

Update application subcomponents that consume the old internal keys:

| Component family | Before | After |
| --- | --- | --- |
| Modal id | `@aware(['id' => ''])` | `@aware(['modalId' => null])` |
| Modal size | `@aware(['size' => 'md'])` | `@aware(['modalSize' => 'md'])` |
| Modal panel class | `@aware(['class' => ''])` | `@aware(['modalClass' => ''])` |
| Modal close icon | `@aware(['closeButton' => true])` | `@aware(['modalCloseButton' => true])` |
| Modal top alignment | `@aware(['fixedTop' => false])` | `@aware(['modalFixedTop' => false])` |
| Modal frame | `@aware(['frame' => null])` | `@aware(['modalFrame' => null])` |
| Modal stimulus | `@aware(['stimulus' => null])` | `@aware(['modalStimulus' => null])` |
| Modal motion | `@aware(['motion' => 'default'])` | `@aware(['modalMotion' => 'default'])` |
| Modal view transition | `@aware(['viewTransition' => false])` | `@aware(['modalViewTransition' => false])` |
| Sheet id | `@aware(['id' => ''])` | `@aware(['sheetId' => null])` |
| Sheet side | `@aware(['side' => 'right'])` | `@aware(['sheetSide' => 'right'])` |
| Sheet size | `@aware(['size' => ...])` | no replacement; size is root-only styling |
| Sheet backdrop | `@aware(['backdrop' => true])` | `@aware(['sheetBackdrop' => true])` |
| Sheet frame | `@aware(['frame' => null])` | `@aware(['sheetFrame' => null])` |
| Sheet lock scroll | `@aware(['lockScroll' => true])` | no replacement; lock scroll is root-only controller config |
| Sheet escape close | `@aware(['closeOnEscape' => true])` | no replacement; escape close is root-only controller config |
| Sheet outside close | `@aware(['closeOnClickOutside' => true])` | no replacement; outside close is root-only controller config |
| Sheet stimulus | `@aware(['stimulus' => null])` | no replacement; stimulus is root-only wiring |
| Sheet motion | `@aware(['motion' => 'default'])` | `@aware(['sheetMotion' => 'default'])` |
| Sheet view transition | `@aware(['viewTransition' => false])` | `@aware(['sheetViewTransition' => false])` |
| Drawer id | `@aware(['id' => ''])` | `@aware(['drawerId' => null])` |
| Drawer direction | `@aware(['direction' => 'down'])` | `@aware(['drawerDirection' => 'down'])` |
| Drawer side | `@aware(['side' => ...])` | no replacement; use `drawerDirection` |
| Drawer size | `@aware(['size' => ...])` | no replacement; size is root-only styling |
| Drawer axis | `@aware(['axis' => 'y'])` | `@aware(['drawerAxis' => 'y'])` |
| Drawer backdrop | `@aware(['backdrop' => true])` | `@aware(['drawerBackdrop' => true])` |
| Drawer frame | `@aware(['frame' => null])` | `@aware(['drawerFrame' => null])` |
| Drawer lock scroll | `@aware(['lockScroll' => true])` | no replacement; lock scroll is root-only controller config |
| Drawer escape close | `@aware(['closeOnEscape' => true])` | no replacement; escape close is root-only controller config |
| Drawer outside close | `@aware(['closeOnClickOutside' => true])` | no replacement; outside close is root-only controller config |
| Drawer stimulus | `@aware(['stimulus' => null])` | no replacement; stimulus is root-only wiring |
| Drawer motion | `@aware(['motion' => 'default'])` | `@aware(['drawerMotion' => 'default'])` |
| Drawer view transition | `@aware(['viewTransition' => false])` | `@aware(['drawerViewTransition' => false])` |

Modal content, Sheet content and Drawer content now throw when rendered without their owning root. Render the owner in
the same Blade tree so it can supply the scoped controller, frame and overlay context. For Turbo Streams, replace the
content inside the overlay's frame or render the owning root instead of rendering the dependent content subcomponent
alone. Modal, Sheet and Drawer triggers still render standalone. Pass `frame` or `data-turbo-frame` explicitly to a
standalone Modal trigger when it should target a layout-shared Modal frame.

### Component-aware context keys are scoped

Tabs, Accordion and Side Panel no longer expose the generic `identifier` component-data key. Side Panel also no longer
exposes its resolved id as `panelId`; the public `panel-id` input prop is unchanged. These generic keys allowed an
unrelated intermediate Blade component to silently replace context consumed through `@aware`.

Update application subcomponents that consume the old keys:

| Component family | Before | After |
| --- | --- | --- |
| Tabs | `@aware(['identifier' => 'tabs'])` | `@aware(['tabsIdentifier' => 'tabs'])` |
| Accordion | `@aware(['identifier' => 'accordion'])` | `@aware(['accordionIdentifier' => 'accordion'])` |
| Side Panel controller | `@aware(['identifier' => 'side-panel'])` | `@aware(['sidePanelIdentifier' => 'side-panel'])` |
| Side Panel panel id | `@aware(['panelId' => null])` | `@aware(['sidePanelPanelId' => null])` |

Tabs triggers and panels, Accordion items, and Side Panel panels and triggers now throw when rendered without their owning
root. Render the owner in the same Blade tree so it can supply the scoped controller, state and ARIA context. For Turbo
Streams, replace the subcomponent's inner content or render the owning root instead of rendering the subcomponent alone.

### Stimulus component identifiers are no longer duplicated

Chart, Map, Rich Text, and File Upload no longer expose the redundant generic `identifier` component-data key. Their
public `controller` prop is unchanged, and custom identifiers still prefix every component-owned Stimulus value, target,
action, outlet selector, and protected attribute.

Application PHP code that read `$component->identifier` should read `$component->controller` instead. Application
subcomponents using `@aware(['identifier' => ...])` should receive their identifier explicitly; these four roots do not
publish descendant context.

### The `controller` prop is validated

Every component that swaps its Stimulus identifier — Accordion, Carousel, Chart, File Upload, Map, Read More, Rich Text,
Sidebar, Side Panel and Tabs — now rejects a `controller` value that is not a valid Stimulus identifier, throwing
`InvalidArgumentException` with `Invalid <component> controller identifier.`. File Upload already enforced this; the rule
is now shared by all ten.

The identifier is interpolated into attribute *names* (`data-{controller}-url-value`), which no escaping layer covers, so
a value carrying a quote or a space closed the attribute and injected arbitrary markup into the rendered tag.

Accepted: lowercase letters, digits, `_` and `-`, starting with a letter or digit — `sales-chart`, `chart2`, `my_chart`,
`turbo--progress`. Rejected: uppercase (`salesChart`), whitespace, quotes, and every other character. Rename any custom
identifier that does not fit, and rename the matching controller file so the two still line up.

### Form and Progress context keys are scoped

Form and Progress now expose descendant state through family-specific component data instead of generic keys an
intermediate Blade component can replace. They also no longer expose their public props as generic component data.

Update application subcomponents that consume the old keys:

| Component family | Before | After |
| --- | --- | --- |
| Conditional Field state | `@aware(['formState' => null])` | `@aware(['conditionalFieldState' => null])` |
| Progress percentage | `@aware(['formattedPercentage' => null])` | `@aware(['progressPercentage' => null])` |

`<hw:conditional-field>` remains valid without `<hw:form>`: pass its local `state` prop, rely on Laravel `old()` input,
and mount the `conditional-fields` controller on an appropriate ancestor when runtime updates are required.

`<hw:progress.value>` without rendered slot content reads the percentage from its nearest Progress root and throws without
one. Non-empty explicit content remains standalone. When standalone or Turbo Stream content may render empty, pass the
new `standalone` prop to distinguish that intentional empty value from a missing owner.

Progress now resolves explicit tracks structurally, so package and raw tracks belong to the nearest Progress root even
when a wrapper's caller slot rendered the track before creating that root. The root and every Progress subcomponent now
reserve their documented `data-slot`; migrate application hooks passed through `data-slot` to `class`, `id` or another
`data-*` attribute.

### Stimulus lazy loader v2 and critical controller policy

The automatic migration described below applies to the historical release. For current versions, follow
[End of automatic lazy-loader v1 migration](#end-of-automatic-lazy-loader-v1-migration) instead.

The generated controller loader now requires `@emaia/stimulus-lazy-loader ^2.0.0`. Re-run the installer to update an
existing dependency and regenerate `resources/js/controllers/index.js`:

```bash
php artisan hotwire:install --skip-install
bun install
```

Or use `php artisan hotwire:check --fix`; it detects v1 in either `dependencies` or `devDependencies` and updates the
same section.

The v2 loader removes the old fixed debounce and Turbo event listeners. The generated stub can now mix lazy and eager
controllers, driven by the new `controllers.preload` and `controllers.eager` config arrays. Both default to empty, so
upgrading does not move any controller into the initial bundle automatically.

If your app has a hand-written `resources/js/controllers/index.js`, it remains protected. Update its loader dependency
and registry manually, or run `hotwire:install --force` to return to the generated plan.

### Toast is native: Sonner removed, components renamed

The toast stack is now implemented by the package. `@emaia/sonner` is gone from the runtime, the catalog and the
lockfile, and React and React DOM stop being installed as its peers.

**Rename.** `<hw:flash-container>` becomes `<hw:toaster>` and `<hw:flash-message>` becomes `<hw:toast>`. There are no
compatibility aliases — the old tags no longer resolve. The `FlashContainer` and `FlashMessage` classes are now
`Toaster` and `Toast`.

```blade
{{-- before --}}
<hw:flash-container position="bottom-right" />
<hw:flash-message />

{{-- after --}}
<hw:toaster position="bottom-end" />
```

The viewport's default `id` changes from `flash-container` to `toaster`, which is also the default Turbo Stream
append target. Update any `->append('flash-container', …)` in your controllers and macros.

**`position` values changed.** `-left` and `-right` become `-start` and `-end`, matching `align` on Popover,
Dropdown and Hover Card, and following the document's writing direction:

| before          | after           |
|-----------------|-----------------|
| `top-left`      | `top-start`     |
| `top-right`     | `top-end`       |
| `bottom-left`   | `bottom-start`  |
| `bottom-right`  | `bottom-end`    |

`top-center` and `bottom-center` are unchanged.

**Props removed.** One line each:

- `rich-colors` — types are shown by glyph now; `error` is the only tinted one, since `destructive` is the only
  status colour in the token set.
- `theme` — the toast inherits `html[data-theme]` through the tokens; there is no theme logic in JavaScript.
- `invert` — a Sonner-ism that competed with the package's own `data-theme`.
- `gap`, `offset`, `mobile-offset` — now the CSS custom properties `--toast-gap`, `--toast-offset` and
  `--toast-mobile-offset`, settable on `[data-slot="toaster"]`.
- `dir` — inherited from the document; the stylesheet uses logical properties.
- `hotkey` — replaced by a landmark plus a fixed <kbd>F6</kbd>, as in Radix and Base UI. The name also collided with
  Button's `hotkey` prop, which means something else entirely.
- `custom-aria-label` — a single label repeated on every toast overrode each card's own text for screen readers.
  Cards are announced from their title and description.
- `swipe-directions` — swipe-to-dismiss is not part of the native implementation. Sonner inherited the gesture from
  its own runtime; here it would have to be written, and it is tracked separately. Toasts are dismissed by the close
  button, which is now always visible, or by their timer.

**Emitting from JavaScript changed.** Applications that imported Sonner directly will break:

```js
// before
import { toast } from "@emaia/sonner/vanilla";
toast.success("Saved");

// after — no import
window.toaster.success("Saved");
```

`window.toaster` now exposes `toast()`, `success()`, `error()`, `warning()`, `info()`, `dismiss(id)` and
`destroy()`. Nothing else on it is contract.

**CSS.** Selectors built on Sonner's internals (`[data-sonner-toast]`, `[data-sonner-toaster]`) no longer match.
Style the package slots instead: `toast`, `toast-icon`, `toast-content`, `toast-body`, `toast-title`,
`toast-description`, `toast-close`, and `toaster` for the viewport. The visual appearance is defined by the preset
and the stack geometry by `structural.css`; see
[the component docs](./components/toaster.md#styling) for the custom properties to tune.

**Visual change.** The card follows the shadcn Toast: popover tokens, `rounded-2xl`, lucide glyphs, close button
always visible, and a collapsed stack that scales and clamps to the frontmost card. It does not match Sonner
pixel for pixel, deliberately.

### Navbar items expose `data-active` instead of `data-current`

Navbar items now carry `data-active="true|false"` for the current-state axis, matching Pagination, Sidebar and the
shadcn vocabulary. `aria-current="page"` is unchanged.

Only application CSS that targets the attribute needs updating; the component API and the `current` prop are the same:

```css
/* before */
[data-slot="navbar-item"][data-current="true"] { … }

/* after */
[data-slot="navbar-item"][data-active="true"] { … }
```

### Component mechanics moved out of the presets

The rules that make a component work rather than look a certain way now live in
`resources/css/structural.css`, which every shipped preset imports: the Accordion `::details-content` collapse, the
carousel track geometry, the top-layer `[popover]` reset and the `@source inline(...)` runtime safelist.

Nothing to do if you import a shipped preset. If you maintain a preset of your own, add the import alongside the
token and custom-variant ones, and delete any copy of those rules you were carrying:

```css
@import "../../vendor/emaia/laravel-hotwire/resources/css/structural.css";
```

The carousel geometry previously arrived from `resources/js/controllers/carousel.css`, imported by the controller. That
file is gone; publishing the carousel controller no longer publishes a stylesheet with it.

### Localize Timeago with Intl

Timeago no longer depends on `date-fns`. It now formats relative times with the browser's
`Intl.RelativeTimeFormat` and `Intl.NumberFormat` APIs. Remove `date-fns` from your application if nothing else uses
it; the package no longer installs or checks for that dependency.

Localized wording may change after upgrading, including automatic terms such as `yesterday` instead of `1 day ago`.
If you previously subclassed the controller to assign a `date-fns` locale, remove the subclass and pass a BCP 47
locale directly:

```blade
<hw:timeago :datetime="$post->created_at" locale="pt-BR" />
```

For raw Stimulus markup, set `data-timeago-locale-value="pt-BR"`. When no locale is provided, Timeago uses the
document's `<html lang>` value and then the browser default.

### Replace Frame Or Page contextual slots

`<hw:frame-or-page>` no longer accepts the eager `frameContent` and `pageContent` named slots. Replace
them with class-based contextual subcomponents. Content outside the subcomponents remains shared:

```diff
 <hw:frame-or-page frame="modal" layout="dashboard">
-    <x-slot:frameContent>Modal controls</x-slot:frameContent>
-    <x-slot:pageContent>Page controls</x-slot:pageContent>
+    <hw:frame-or-page.frame>Modal controls</hw:frame-or-page.frame>
+    <hw:frame-or-page.page>Page controls</hw:frame-or-page.page>
     Shared form
 </hw:frame-or-page>
```

The removed slots throw with migration guidance rather than silently dropping content. The new branches
are lazy: Blade does not evaluate the body of a discarded branch.

To let one route target several hosts, replace `frame` with `frames`, add `layout`, and optionally filter
frame-only content by target:

```blade
<hw:frame-or-page :frames="['modal', 'settings-panel']" layout="dashboard">
    <hw:frame-or-page.frame target="modal">Modal controls</hw:frame-or-page.frame>
    <hw:frame-or-page.frame target="settings-panel">Sheet controls</hw:frame-or-page.frame>
    <hw:frame-or-page.page>Page controls</hw:frame-or-page.page>
    Shared form
</hw:frame-or-page>
```

Exactly one of `frame` or `frames` is required, and more than one configured frame requires `layout`.
Do not put the layout outside `<hw:frame-or-page>`: an external wrapper cannot be skipped for frame
requests. Create a route-specific layout component when you need fixed layout props and pass its name to
the `layout` prop.

### Close overlays explicitly before refresh morphs

Modal, Alert Dialog, Drawer, Sheet, and the mobile Sidebar now preserve their controller-owned presence and active
top-layer attributes while Turbo morphs their contents. An open overlay stays open even when the server response contains
the usual closed `data-state` or `data-mobile-state`, `hidden`, and `inert` attributes.

If an application previously closed an overlay by returning closed markup in a page or Turbo Stream refresh morph, make
the close explicit before rendering that response. Use `closeOverlay($request->overlayOrigin())` for frame-backed Modal,
Drawer and Sheet instances, or pass the root id for reusable static markup. A native `refresh` is not a close action.
Custom static overlay flows can call their controller's public `close()` action (`cancel()` for Alert Dialog) before
applying the refresh. Morphing still updates ordinary descendants and `data-motion`.

### Refresh published Frame Src controllers

`turbo--frame-src` now listens on its own element instead of `document` so one instance cannot affect unrelated frame
requests. Mount it on the submitting form, its Turbo Frame, or another ancestor of the form. Instances on a sibling or
descendant no longer receive the bubbling `turbo:before-fetch-request` event and must be moved.

Applications using the vendor-loaded controller update automatically. Refresh package-owned published copies with:

```bash
php artisan hotwire:check --fix
```

The command will not overwrite a marker-free customized `frame_src_controller.js`; manually port its scoped listener,
nearest-frame source resolution, case-insensitive header handling, and explicit-header preservation.

Laravel Hotwire now requires `emaia/laravel-hotwire-turbo ^0.12.0`. Custom `_turbo_frame_src` inputs and
`X-Turbo-Frame-Src` headers must contain either a root-relative path beginning with exactly one `/`, or an absolute
HTTP(S) URL with a trusted host. Path-relative, query-relative, fragment-relative, malformed, and unsafe values are
rejected. When no explicit or session fallback is safe, validation throws instead of redirecting to `/`.

### Rename Pagination frame targets

Pagination and its `link`, `previous`, and `next` subcomponents now expose only `frame`. Replace `turbo-frame` or
`turboFrame` props with `frame`; there is no compatibility alias. Raw `data-turbo-frame` remains available as a native
attribute on actionable subcomponents.

```diff
- <hw:pagination :paginator="$users" turbo-frame="results" />
+ <hw:pagination :paginator="$users" frame="results" />
```

### Use supported `as` values

Polymorphic `as` values are now normalized and validated. Update custom tags to the component allowlist: Button
`button|a`; Badge `span|a`; Item `div|a|button`; Sticky `div|header|footer|aside|nav|section`; Button Group Text
`div|span|p`; Hover Card Trigger `button|a`; Navbar Item `a|button|span`; Modal Trigger/Close `button|a`; Attachment
Trigger `button|a|div|span`; Conditional Field `fieldset|div`. Native button types are limited to
`button|submit|reset`. Attachment Action delegates its `as` value to Button and therefore uses the same `button|a`
allowlist. Conditional Field prefers `as`; its documented `tag` input remains as a validated compatibility input.

### Update strict `as-child` triggers

`dropdown.trigger as-child` now requires exactly one root `<button>` or `<a>`. Empty slots, text-only content,
non-interactive roots, and multiple root elements now throw during rendering. Wrap custom trigger content in one native
button or anchor before upgrading.

### Keep one managed overlay frame host

Modal, Drawer, and Sheet reject multiple content subcomponents when `frame` is set. Use exactly one matching
`modal.content`, `drawer.content`, or `sheet.content`; do not add a raw `<turbo-frame>` with the same id because the root
component owns that host.

---

## Upgrading to `0.58.0`

`0.58.0` replaces the Dropzone-backed File Upload component and controller with a native file input, drag-and-drop
handling and `XMLHttpRequest` uploads. This is a breaking migration for applications that used Dropzone-specific props,
markup, CSS or controller extensions.

### Replace Dropzone component options

The `options` prop and `preview_template` slot have been removed. Replace Dropzone configuration with the File Upload
props for that behavior, such as `accept`, `max-size-bytes`, `max-files`, `parallel-uploads`, `param-name`, `delete-url`,
`mode` and `output-mode`. Native attachment cards now use the package's reusable
[`Attachment`](components/attachment.md) primitive. When the endpoint returns a raw Turbo Stream body, the component now
uses `mode="turbo-stream"` and disables its built-in card and newly emitted upload-response input automatically:

```blade
<hw:file-upload
    url="{{ route('uploads.store') }}"
    mode="turbo-stream"
/>
```

The old `turbo-stream`, `preview` and `emit-hidden` props are replaced without aliases before this release. Managed JSON
uploads use `output-mode="full|preview|hidden|none"`; `full` is the default. Raw stream responses are server-owned and
require `output-mode="none"`, which is resolved automatically. Explicit `value` and matching `old()` values remain as
preserved hidden inputs for edit and validation round-trips. An optional `stream` string inside a managed JSON response is
a separate hybrid protocol: it works without another prop and preserves the selected output mode.

```diff
- <hw:file-upload turbo-stream />
+ <hw:file-upload mode="turbo-stream" />

- <hw:file-upload :preview="false" :emit-hidden="false" />
+ <hw:file-upload output-mode="none" />

- <hw:file-upload :preview="false" />
+ <hw:file-upload output-mode="hidden" />

- <hw:file-upload :emit-hidden="false" />
+ <hw:file-upload output-mode="preview" />
```

Dropzone `dict*` option names are no longer accepted, and `messages` no longer maps short keys to Dropzone dictionaries.
Use the native keys documented in [`File Upload`](components/file-upload.md#messages), including `idle`, `idleMultiple`,
`hint`, `button`, `uploading`, `uploaded`, `uploadFailed`, `serverRejected`, `clearAll`, `cleared`, `removed`, `removeFile`, `retry`,
`fileTooBig`, `invalidFileType`, `maxFilesExceeded` and `deleteFailed`:

```diff
- :options="['dictDefaultMessage' => 'Drop files', 'dictFileTooBig' => 'Too large']"
+ :messages="['idleMultiple' => 'Drop files', 'fileTooBig' => 'Too large']"
```

There is no native equivalent for Dropzone-only options or messages outside the documented File Upload API.

Named `dropzone` slots now resolve `dropzone-variant="auto"` to the content-sized `bare` surface. The slot owns its
dimensions, aspect ratio, border, background, radius, clipping, hover, focus and state treatment; the package retains
the interaction wiring and an absolute image preview layer that does not affect layout. If a custom slot should keep the
package's dashed drop area, set `dropzone-variant="default"` explicitly.

### Replace Dropzone markup and CSS

Remove custom `.dropzone`, `.dz-*`, `data-dz-*` and `preview_template` markup. Restyle the native UI through its semantic
hooks: `data-slot="file-upload"`, `data-slot="file-upload-dropzone"`, `data-slot="attachment-group"`,
`data-slot="attachment"`, `data-state="idle|uploading|processing|error|done"`, `data-density` and `data-view`. See the
complete [File Upload styling hooks](components/file-upload.md#styling-hooks).

### Port customized controllers

The `defaultOptions()` and `afterInit()` extension hooks, `this.dropzone` instance and Dropzone events have been removed.
Move supported configuration to component props. In controller subclasses, use normal Stimulus lifecycle overrides and
the public `file-upload:*` events instead; call `super.connect()`/`super.disconnect()` when overriding lifecycle methods
and clean up any app listeners in `disconnect()`.

Applications loading the controller from `vendor` receive the native implementation after the Composer update. Refresh
package-owned published copies with:

```bash
php artisan hotwire:check --fix
```

The command replaces outdated files that still carry the `// @hotwire-package` marker. It will not overwrite a
marker-free customized `file_upload_controller.js`; manually port those customizations to the native controller and
remove any Dropzone imports or assumptions.

### Remove Dropzone from the application

File Upload no longer declares `@deltablot/dropzone`. `hotwire:check --fix` does not remove unused application
dependencies, so remove it explicitly with your package manager, for example:

```bash
npm uninstall @deltablot/dropzone
```

Use the equivalent `bun remove`, `pnpm remove` or `yarn remove` command when applicable, and remove any app-level
Dropzone CSS imports.

---

## Upgrading to `0.57.0`

`0.57.0` unifies floating surfaces and modal overlays on the state-driven Presence lifecycle, with actual finite CSS
motion, interruptible rapid reopen, `motion="none"`, and reduced motion.

**Modal overlays.** Modal, Alert Dialog, Drawer, Sheet and mobile Sidebar no longer use fixed JavaScript duration timers
or visual Stimulus classes.

### Replace duration props

Alert Dialog, Drawer and Sheet no longer accept `open-duration` or `close-duration`. Modal and mobile Sidebar no longer
support their equivalent raw Stimulus values. Use the uniform motion API to disable motion:

```diff
- <hw:alert-dialog :open-duration="500" :close-duration="100">
+ <hw:alert-dialog motion="default">

- <hw:drawer :open-duration="450" :close-duration="450">
+ <hw:drawer>

- <hw:sheet :open-duration="300" :close-duration="300">
+ <hw:sheet>

+ <hw:modal motion="none">
+ <hw:sidebar motion="none">
```

`default` is implied. Customize speed in CSS on the animated backdrop or panel instead of passing milliseconds to
JavaScript.

### Replace raw overlay state and classes

Modal, Alert Dialog, Drawer and Sheet overlay targets now start with:

```html
data-state="closed"
data-motion="default"
hidden
inert
```

Replace custom `data-open` selectors with `data-state` selectors. Remove the following visual class attributes for each
controller identifier:

```text
data-*-hidden-class
data-*-visible-class
data-*-backdrop-hidden-class
data-*-backdrop-visible-class
data-*-dialog-hidden-class
data-*-dialog-visible-class
data-*-open-duration-value
data-*-close-duration-value
```

Keep `data-*-lock-scroll-class` when body scroll locking is enabled. Presence owns native `hidden` and `inert`; closed
CSS must define only a visual state and must not use `display: none`.

Scope state rules to the overlay's direct animated children. Broad descendant selectors leak parent state into nested
overlays and can make a child Modal or Alert Dialog open without motion:

```diff
- [data-slot="modal-overlay"][data-state="open"] [data-slot="modal-positioner"] {
+ [data-slot="modal-overlay"][data-state="open"] > [data-slot="modal-positioner"] {
      opacity: 1;
  }
```

Mobile Sidebar preserves `data-state="expanded|collapsed"` for desktop state and uses
`data-mobile-state="open|closed"` for Presence. Put `data-motion="default|none"` on the sidebar surface.

### Review lifecycle timing

- `opened` and `closed` events now follow actual finite CSS motion instead of configured milliseconds.
- Alert Dialog replays the confirmed click only after actual exit motion settles.
- Deferred Turbo Streams and mobile Sidebar navigation also wait for actual exit motion.
- `turbo:before-cache` closes synchronously without restoring trigger focus.
- Target replacement during Turbo morph rebuilds Presence, focus trap and top-layer ownership around the new nodes.
- Rapid reopen invalidates stale close callbacks and top-layer teardown.
- With no transition or finite animation, completion is immediate.

### Refresh published controllers

Vendor-loaded controllers update automatically. Refresh package-owned published copies and transitive helpers with:

```bash
php artisan hotwire:check --fix
```

The command will not overwrite marker-free customized controllers. Port those manually, including the new `_presence.js`
dependency reached through `_overlay.js`.

**Floating surfaces.** Dropdown, Popover, Hover Card, Multi Select and Tooltip replace the class-driven transition engine
with Presence. Exit motion is interruptible, enter waits for resolved Floating UI placement, and the lifecycle coordinates
`hidden`, `inert`, and native top-layer cleanup.

### Replace floating `data-open` selectors

The floating content of all five surfaces now uses `data-state="open|closed"`; Tooltip applies it to its generated
floating element. Replace selectors scoped to floating content:

```diff
- [data-slot="popover-content"][data-open="false"] {
+ [data-slot="popover-content"][data-state="closed"] {
      opacity: 0;
  }
```

Closed server-rendered content starts with `hidden inert`. During exit it is already `data-state="closed"` and inert, but
remains without `hidden` until motion finishes. Do not add `display: none`, a `hidden` utility, or equivalent hiding to a
floating closed-state selector; Presence owns the `hidden` attribute.

Trigger state is namespaced so composing a Dropdown trigger with Toggle, Sidebar, or another controller does not overwrite
that component's generic `data-state`:

| Surface | Trigger state |
|---|---|
| Dropdown | `data-dropdown-state="open|closed"` |
| Popover | `data-popover-state="open|closed"` |
| Hover Card | `data-hover-card-state="open|closed"` |
| Multi Select | `data-multi-select-state="open|closed"` |

`aria-expanded` remains synchronized on each trigger. Replace any trigger-only `data-state` selectors with the matching
namespaced attribute; keep `data-state` selectors on floating content.

This state migration is limited to Dropdown, Popover, Hover Card, Multi Select and Tooltip. Modal-style overlays continue
to use their existing overlay state contract.

### Replace component motion options

Boolean `transition` props have been removed. Use the semantic `default|none` motion API instead:

| Surface | Before | After |
|---|---|---|
| Dropdown content | `<hw:dropdown.content :transition="false">` | `<hw:dropdown.content motion="none">` |
| Popover content | `<hw:popover :transition="false">` | `<hw:popover.content motion="none">` |
| Hover Card content | `<hw:hover-card :transition="false">` | `<hw:hover-card.content motion="none">` |
| Multi Select root | No per-instance option | `<hw:multi-select motion="none" />` |
| Tooltip controller | Fixed built-in timing | `data-tooltip-motion-value="default|none"` |

`default` is the default and can be omitted. Tooltip remains a standalone controller API; use its Stimulus value rather
than a Blade content prop.

### Migrate custom floating CSS

The `_transition.js` helper and all `data-transition-*` attributes have been removed. Delete those attributes from custom
markup and move visual states into CSS keyed by `data-state`:

```css
[data-slot="dropdown-menu"] {
    opacity: 1;
    scale: 1;
    translate: 0 0;
    transition: opacity 150ms ease, scale 150ms ease, translate 150ms ease;
}

[data-slot="dropdown-menu"][data-state="closed"] {
    opacity: 0;
    scale: .95;
    translate: 0 -.25rem;
    pointer-events: none;
}
```

The selected preset transitions only `opacity`, `scale`, and `translate`; it no longer transitions `display`. Custom finite
CSS animations are also supported. Presence suppresses transition and animation while preparing the first placement,
temporarily enforces that suppression for `motion="none"` and `prefers-reduced-motion: reduce`, detects the actual CSS
duration otherwise, and invalidates stale teardown on rapid reopen. CSS transitions reverse naturally from their current
interpolated state.

The Stimulus `hidden` classes were also removed from Dropdown, Popover, Hover Card, and Multi Select. Remove
`data-dropdown-hidden-class`, `data-popover-hidden-class`, `data-hover-card-hidden-class`, and
`data-multi-select-hidden-class` from custom roots, and remove their corresponding class from floating content. Presence
now owns the native `hidden` attribute; a leftover class such as `class="hidden"` will prevent the surface from opening.

### Refresh published controllers

Applications using controllers directly from `vendor` receive the new helpers automatically after Composer updates. If
you published any of the five controllers for customization, refresh package-owned copies and their shared helpers:

```bash
php artisan hotwire:check --fix
```

The command replaces outdated files that still carry the package marker. It refuses to overwrite user-owned files without
that marker; manually port custom changes in those files, remove imports of `_transition.js`, and add `_presence.js` plus
`_top_layer.js` where the updated controller requires them. Delete any stale published `_transition.js` after its imports
are gone.

### Review Dropdown mobile placement

Mobile placement now has priority over collapsed placement as a complete `(side, align)` profile. While `mobile-media`
matches, a missing `mobile-side` falls back to normal `side`, and a missing `mobile-align` falls back to normal `align`.
Neither missing value falls through to `collapsed-side` or `collapsed-align`; collapsed overrides apply only outside the
mobile viewport.

For example, `side="top" align="start" mobile-side="bottom" collapsed-side="right" collapsed-align="end"` resolves to
`bottom-start` on mobile, including inside a collapsed Sidebar.

### Update collapsed Sidebar tooltip selectors

If an icon-only Sidebar uses conditional tooltips, include the mobile state so a persisted desktop collapse does not show
redundant tooltips over visible labels in the mobile drawer:

```html
<!-- Before -->
data-tooltip-enabled-when-value="[data-slot=sidebar][data-collapsible=icon]"

<!-- After -->
data-tooltip-enabled-when-value="[data-slot=sidebar][data-collapsible=icon][data-mobile-state=closed]"
```

### Placement and top-layer behavior

Floating content remains closed and inert until its first placement resolves. Even `open="true"` is server-rendered as
`data-state="closed" hidden inert` to avoid an unpositioned flash; the controller then opens it without enter motion.
Triggers still reflect the configured logical open state. These Floating UI surfaces require Stimulus and do not provide
a no-JavaScript expanded fallback.
`data-side` and `data-align` always describe the resolved placement after any flip, and stale asynchronous results are
ignored. All five surfaces use native top-layer promotion when supported; Tooltip can therefore render above Modal and
Drawer. Toaster remains separate.

`popover:opened` and `hover-card:opened` now fire after the first placement, as soon as content becomes interactive and
enter motion begins. They do not wait for the CSS transition to finish. Their `closed` events continue to fire when
closing begins.

Top-layer promotion changes the containing block. `strategy="fixed"` uses viewport-relative coordinates;
`strategy="absolute"` uses page/document coordinates while native top layer is active, not the nearest positioned
ancestor. In browsers without native Popover support, `absolute` falls back to normal offset-parent behavior and may be
clipped by ancestors.

When the selected preset is not loaded, reset the browser's native Popover positioning defaults with
`[data-hotwire-top-layer][popover] { inset: auto; margin: 0; }` and define border and padding for each floating surface.
Standalone Tooltip CSS must also set `overflow: visible` so its arrow is not clipped.

Target replacement and `turbo:before-cache` now clean up Presence, positioning, and top-layer state immediately.

---

## Upgrading to `0.32.0`

`0.32.0` introduces the design system foundation (semantic tokens, OKLCH palette, dark mode via `data-theme`, `Variants` helper, embedded icon subset). All shipped components were repainted to consume the new tokens — visible without code changes in the host app, but the painted result is different.

### What changes automatically (no action required)

- Modal, Confirm-dialog, Dropdown, Form primitives (Input, Label, Select, Textarea, File, Error, Description), Flash-message, Toaster, Spinner and the auxiliary components ship with the new token-aligned palette and spacing.
- All controllers ship from the vendor directory via `import.meta.glob` — no `php artisan hotwire:controllers <name>` step is required to make a `<hw:*>` work in a fresh app.
- `hotwire:install` adds a `@hotwire` Vite alias to your `vite.config.{ts,mjs,js}` so user code can extend a vendor controller via a clean import (`import CarouselController from '@hotwire/carousel_controller.js'`). The alias is added idempotently — re-running `hotwire:install` is a no-op when the key is already present. If your config doesn't match the Laravel-stock shape, the command prints the snippet for manual paste instead of writing the file. See [extending-controllers.md](extending-controllers.md).
- The `Icon` component (`<hw:icon name="..." />`) replaces inline SVGs in the shipped components.

### hotwire:install dependency modes

The `hotwire:install` command exposes three modes for adding npm dependencies to your app's `package.json`. The default favours zero-friction DX (every component works out of the box); the other two are for projects that want to opt into a leaner footprint.

| Command | What it adds | Loader stub shape |
|---|---|---|
| `php artisan hotwire:install` | Core deps (`@hotwired/stimulus`, `@hotwired/turbo`, `@emaia/stimulus-lazy-loader`) **plus every catalog dep** declared by package controllers (Floating UI, echarts, leaflet, embla-carousel, tiptap stack, maska, sonner). Everything works without further setup. | Globs every package controller — no exclusions |
| `php artisan hotwire:install --with-deps=carousel,chart,map` | Core deps **plus only the npm deps required by the listed controllers**. Accepts comma-separated values or repeated `--with-deps=X` flags. | Globs zero-dep controllers + only the opted-in com-dep controllers; everything else is excluded so `vite build` never resolves their missing imports |
| `php artisan hotwire:install --core-only` | Core deps **only**. No catalog deps. | Globs zero-dep controllers only; every com-dep controller excluded |

End-user runtime cost is identical across the three modes: Vite's dynamic-import code-splitting ships only the chunks for controllers that actually mount in the DOM. The trade-off is purely on the dev side — `node_modules` size, install time and `vite build` time scale with what's installed.

`--core-only` and `--with-deps` are mutually exclusive — the command fails if both are passed.

`--with-deps=<name>` validates each controller name against the catalog and fails fast on a typo.

### Package manager install runs by default

`hotwire:install` runs your package manager (bun / pnpm / yarn / npm, auto-detected from the lockfile) right after writing `package.json`. In interactive mode it prompts with `Run bun install now?` (default yes); in `--no-interaction` mode it runs without prompting.

| Flag | Effect |
|---|---|
| (no flag) | Default behaviour — runs the package manager (prompted in interactive mode, automatic in `--no-interaction`) |
| `--skip-install` | Skip the package manager step entirely; leaves dep fetching to the caller (useful in CI pipelines that wrap their own `npm ci` step) |
| `--fix` | Auto-apply `hotwire:check --fix` during the post-install verification — pairs with `--no-interaction` for end-to-end automation |

Fully-automated install for CI:

```bash
php artisan hotwire:install --with-deps=modal,dropdown --fix --no-interaction
```

This: scaffolds, adds deps + `@hotwire` alias, runs `bun install`, runs `hotwire:check --fix` (regenerates the loader stub and adds any drifted npm deps), runs `bun install` again if needed, and never prompts. The previous `--install` flag has been removed — install is now the default. The previous `hotwire:check --install` is similarly inverted to `--skip-install`.

### Loader stub is now generated

Starting `0.32.0`, `resources/js/controllers/index.js` is **generated** by `hotwire:install` (and re-generated by `hotwire:check --fix`) rather than copied bit-for-bit from a stub. The file starts with this marker:

```js
// AUTO-GENERATED by hotwire:install — DO NOT EDIT MANUALLY.
// Re-run `php artisan hotwire:install` (or `hotwire:check --fix`) to regenerate.
```

`hotwire:install` recognises the marker and silently regenerates the file (no `--force` prompt) when you re-run install with different flags. A hand-written `index.js` without the marker is treated as user-owned and never touched without explicit `--force`.

### Detecting drift between install config and view usage

When you install with `--with-deps=carousel` and later add `<hw:chart>` to a view, the build will succeed (chart is excluded from the stub) but Stimulus won't register the chart controller — the component renders inert. To catch this:

- `hotwire:check` reports `chart  excluded from loader stub  (used in views; re-run install with --with-deps including chart, or hotwire:check --fix)`.
- `hotwire:check --fix` regenerates the stub to include `chart`, and adds the missing npm dep to `package.json`. Run your package manager install command (`bun install`, etc.) afterwards.
- `hotwire:install` automatically runs `hotwire:check` after a `--with-deps` or `--core-only` install, so any drift in pre-existing views surfaces immediately.

### What you must do manually

#### 1. Remove the obsolete `@source` directive for package CSS

Tailwind processes utilities used by imported CSS presets directly. Scanning those CSS files as content is unnecessary and does not change the generated output.

If an earlier install added the package CSS source to `resources/css/app.css`, remove it:

```diff
- @source '../../vendor/emaia/laravel-hotwire/resources/css/**/*.css';
```

New installs omit this directive automatically.

#### 2. Re-publish the CSS stub if you customised it

If you ran `hotwire:install` before `0.32.0` and have *not* customised `resources/css/app.css`, the simplest path is:

```bash
php artisan hotwire:install --only=css --force
```

If you *have* customised the file, copy the new pieces manually:

- `@import "tailwindcss";`
- `@custom-variant turbo-*` / `form-busy` / `frame-busy` / `in-turbo-frame` / `modal` / `dark` directives.
- `@theme inline { … }` block mapping `--color-*` tokens to the underlying CSS variables (used by Tailwind utilities like `bg-primary`, `text-muted-foreground`).
- `@layer base { * { border-color: var(--border); outline-color: var(--ring); } body { background-color: var(--background); color: var(--foreground); } }`.
- `:root { … }` light palette and `[data-theme="dark"] { … }` dark overrides.

Full reference: [`docs/theming.md`](theming.md).

#### 3. Wire up the dark mode trigger (optional)

`[data-theme="dark"]` on `<html>` activates the dark palette. There is no packaged toggle yet. If you want dark mode now, set the attribute yourself (server-side, inline script, or via your own toggle).

```html
<html data-theme="dark">
```

### Visual diff — what apps relying on the old paint will see

If your app *relied* on the prior appearance of shipped components (e.g. screenshots, design specs), expect these substitutions in the rendered HTML:

| Component area | Before (`0.31.x`) | After (`0.32.0`) |
|---|---|---|
| Body background | not styled by the package | `var(--background)` via `@layer base` |
| Modal panel | `bg-white` + `bg-gray-50` borders | `bg-background ring-1 ring-foreground/10` |
| Modal backdrop | `bg-slate-600/80` | `bg-black/10 backdrop-blur-xs` |
| Confirm-dialog confirm | `bg-red-600 hover:bg-red-700 text-white` | `bg-destructive text-destructive-foreground hover:bg-destructive/90` |
| Confirm-dialog cancel | `bg-white border-gray-300 text-gray-700` | `bg-background border-input text-secondary-foreground hover:bg-accent` |
| Input / Textarea / Select | `border-gray-300 bg-white text-gray-900` | `border-input bg-background text-foreground focus-visible:border-ring focus-visible:ring-ring/50` |
| Input error state | `border-red-500` | `aria-invalid:border-destructive aria-invalid:ring-destructive/20` |
| Label | `text-gray-700` | `text-foreground` |
| Description | `text-gray-600` | `text-muted-foreground` |
| Error message | `text-red-600` | `text-destructive` |
| Spinner / Scroll-progress | hardcoded hues | semantic tokens (`text-foreground/50`, `bg-primary`) |
| Inline SVG close buttons | one-off `<svg>` per component | `<hw:icon name="x" />` |

Custom classes you pass through `class="..."` on the component are unaffected — only the package's own defaults moved.

### Verifying the upgrade

1. Run `php artisan hotwire:check` — confirms catalog npm deps are present, reports any controller files diverging from the vendor's `// @hotwire-package` marker.
2. Run `bun run build` (or `vite build`) and visually inspect the resulting `dist/assets/*.css`. Confirm that semantic tokens (`--background`, `--foreground`, `--primary`, …) are defined.
3. Open the components in a browser:
   - Light mode: `<html>` with no `data-theme` attribute.
   - Dark mode: set `data-theme="dark"` on `<html>` and confirm the palette inverts.

### Rollback

If the visual change is disruptive and you need to ship before adopting:

- Pin to `^0.31.0` in `composer.json` until you can schedule the visual migration.
- The class substitutions are not one-way — you can keep overriding the package classes per-component via the `class="..."` attribute on each `<hw:*>` instance if a holistic re-theme is not yet feasible.

---

## Upgrading to `0.33.0`

`0.33.0` moves shipped component styling from inline Tailwind classes in Blade views to CSS presets based on semantic attributes.

### Update `resources/css/app.css`

Re-run the CSS installer if your app has not customised the file:

```bash
php artisan hotwire:install --only=css --force
```

If you customised it, keep your app CSS and add the preset import manually:

```css
@import "tailwindcss";

@import '../../vendor/emaia/laravel-hotwire/resources/css/presets/nova.css';
```

Available preset: `nova`.

### Update component CSS overrides

Overrides that targeted package Tailwind classes should move to semantic selectors:

```css
/* Before: coupled to internal classes */
.my-page .bg-primary { ... }

/* After: coupled to component intent */
.my-page [data-slot="button"][data-variant="default"] { ... }
```

Props and public HTML attributes are preserved. Custom `class="..."` values still pass through to the rendered element.
