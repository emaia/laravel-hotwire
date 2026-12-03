<?php

use Emaia\LaravelHotwire\Support\CssInterpolationSyntax;
use Emaia\LaravelHotwire\Support\CssPresetFiles;
use Emaia\LaravelHotwire\Support\CssRules;
use Emaia\LaravelHotwire\Support\PresetAxes;

$stubPath = realpath(__DIR__.'/../../stubs/resources/css/app.css');
$foundationPath = realpath(__DIR__.'/../../resources/css/foundation.css');
$tokensPath = realpath(__DIR__.'/../../resources/css/tokens.css');
$variantsPath = realpath(__DIR__.'/../../resources/css/custom-variants.css');

dataset('design presets', fn () => collect(glob(__DIR__.'/../../resources/css/presets/*.css') ?: [])
    ->mapWithKeys(fn (string $path): array => [pathinfo($path, PATHINFO_FILENAME) => [pathinfo($path, PATHINFO_FILENAME)]])
    ->all());

function presetVisualCss(string $preset): string
{
    return app(CssPresetFiles::class)->source($preset)->visualCss();
}

// --- Token system and install stub ---

it('exposes shared foundations through one portable facade in canonical order', function () use ($foundationPath) {
    expect(file_get_contents($foundationPath))->toBe(<<<'CSS'
        @import "./tokens.css";
        @import "./custom-variants.css";
        @import "./structural.css";

        CSS);
});

it('imports only the public foundation facade from shipped preset entrypoints', function (string $preset) {
    $entrypoint = file_get_contents(app(CssPresetFiles::class)->path($preset));

    expect($entrypoint)
        ->toStartWith('@import "../foundation.css";')
        ->not->toContain('@import "../tokens.css";')
        ->not->toContain('@import "../custom-variants.css";')
        ->not->toContain('@import "../structural.css";');
})->with('design presets');

it('contains @theme inline block', function () use ($tokensPath) {
    expect(file_get_contents($tokensPath))->toContain('@theme inline');
});

it('declares all semantic color tokens', function () use ($tokensPath) {
    $css = file_get_contents($tokensPath);
    $required = [
        '--color-background',
        '--color-foreground',
        '--color-card',
        '--color-card-foreground',
        '--color-popover',
        '--color-popover-foreground',
        '--color-primary',
        '--color-primary-foreground',
        '--color-secondary',
        '--color-secondary-foreground',
        '--color-muted',
        '--color-muted-foreground',
        '--color-accent',
        '--color-accent-foreground',
        '--color-destructive',
        '--color-destructive-foreground',
        '--color-border',
        '--color-backdrop',
        '--color-input',
        '--color-ring',
        '--color-sidebar',
        '--color-sidebar-foreground',
        '--color-sidebar-primary',
        '--color-sidebar-primary-foreground',
        '--color-sidebar-accent',
        '--color-sidebar-accent-foreground',
        '--color-sidebar-border',
        '--color-sidebar-ring',
    ];

    foreach ($required as $token) {
        expect($css)->toContain("{$token}: var(");
    }
});

it('declares all radius tokens', function () use ($tokensPath) {
    $css = file_get_contents($tokensPath);

    foreach (['--radius-sm', '--radius-md', '--radius-lg', '--radius-xl', '--radius-2xl', '--radius-3xl', '--radius-4xl'] as $token) {
        expect($css)->toContain($token);
    }
});

it('lets Bloom own its palette and geometry scale without touching the shared defaults', function () use ($tokensPath) {
    $tokens = file_get_contents($tokensPath);
    $bloom = presetVisualCss('bloom');
    $nova = presetVisualCss('nova');
    $palette = ['--primary:', '--accent:', '--muted:', '--ring:', '--border:', '--sidebar:'];

    expect($tokens)->toContain('--radius: 0.625rem')
        ->and($bloom)->toContain('--radius:')
        ->and($nova)->not->toContain('--radius:');

    foreach ($palette as $token) {
        expect(substr_count($bloom, $token))->toBeGreaterThanOrEqual(2, "Bloom must redefine {$token} for both themes.")
            ->and($nova)->not->toContain($token);
    }
});

it('caps the Bloom control radius so small controls never resolve to a circle', function () {
    expect(presetVisualCss('bloom'))
        ->toContain('--radius-control:')
        ->toContain('min(');
});

it('uses proportional scaling for radius derivations', function () use ($tokensPath) {
    expect(file_get_contents($tokensPath))
        ->toContain('--radius-sm: calc(var(--radius) * 0.6)')
        ->toContain('--radius-md: calc(var(--radius) * 0.8)')
        ->toContain('--radius-xl: calc(var(--radius) * 1.4)')
        ->toContain('--radius-2xl: calc(var(--radius) * 1.8)')
        ->toContain('--radius-3xl: calc(var(--radius) * 2.2)')
        ->toContain('--radius-4xl: calc(var(--radius) * 2.6)');
});

it('contains light and dark OKLCH token values', function () use ($tokensPath) {
    $css = file_get_contents($tokensPath);

    expect($css)
        ->toContain(':root')
        ->toContain('[data-theme="dark"]')
        ->toContain('oklch(');

    foreach (['--background:', '--foreground:', '--primary:', '--primary-foreground:', '--destructive:', '--radius:'] as $variable) {
        expect($css)->toContain($variable);
    }
});

it('advertises the active browser color scheme on default and explicit theme scopes', function () use ($tokensPath) {
    expect(file_get_contents($tokensPath))
        ->toMatch('/:root\s*\{[^}]*color-scheme:\s*light;/s')
        ->toMatch('/\[data-theme="light"\]\s*\{[^}]*color-scheme:\s*light;/s')
        ->toMatch('/\[data-theme="dark"\]\s*\{[^}]*color-scheme:\s*dark;/s');
});

it('guards package light tokens from explicit dark roots', function () use ($tokensPath) {
    expect(file_get_contents($tokensPath))
        ->toMatch('/:where\(:root:not\(\[data-theme="dark"\]\)\)\s*,\s*\[data-theme="light"\]\s*\{/s');
});

it('scopes backdrop defaults with the active color theme', function () use ($tokensPath) {
    expect(file_get_contents($tokensPath))
        ->toMatch('/:where\(:root:not\(\[data-theme="dark"\]\)\)\s*,\s*\[data-theme="light"\]\s*\{[^}]*--backdrop:/s')
        ->toMatch('/\[data-theme="dark"\]\s*\{[^}]*--backdrop:/s');
});

it('contains the base layer border and outline contract', function () use ($tokensPath) {
    expect(file_get_contents($tokensPath))
        ->toContain('@layer base')
        ->toContain('@apply border-border outline-ring/50');
});

it('does not scan package sources because presets and runtime safelists compile through imports', function () use ($stubPath) {
    $css = file_get_contents($stubPath);

    expect($css)
        ->not->toContain('@source')
        ->not->toContain('resources/views/**/*.blade.php')
        ->not->toContain('src/Components/**/*.php');
});

it('safelists runtime classes applied by Stimulus controllers', function () {
    $css = file_get_contents(dirname(__DIR__, 2).'/resources/css/structural.css');

    expect($css)
        ->toContain('@source inline(')
        ->toContain('hidden')
        ->toContain('overflow-hidden');
});

it('keeps back to top appearance in each preset and mechanics in the structural foundation', function (string $preset) {
    $css = presetVisualCss($preset);
    $structural = File::get(__DIR__.'/../../resources/css/structural.css');
    $axes = (new PresetAxes)->extract($css);

    expect(presetDeclaration($css, '[data-slot="back-to-top"][data-visible="false"]'))
        ->toContain('pointer-events-none')
        ->and(presetDeclaration($css, '[data-slot="back-to-top"][data-visible="true"]'))
        ->toContain('pointer-events-auto')
        ->and($axes['back-to-top']['data-variant'] ?? [])
        ->not->toBeEmpty()
        ->toEqualCanonicalizing($axes['button']['data-variant'] ?? [])
        ->and($axes['back-to-top']['data-size'] ?? [])
        ->not->toBeEmpty()
        ->toEqualCanonicalizing($axes['button']['data-size'] ?? [])
        ->and(File::get(__DIR__.'/../../resources/css/presets/'.$preset.'/back-to-top.css'))
        ->not->toContain('@media (prefers-reduced-motion: reduce)')
        ->and($structural)
        ->toContain('@media (prefers-reduced-motion: reduce) {')
        ->toContain('[data-slot="back-to-top"][data-visible]')
        ->toContain('position: fixed')
        ->toContain('[data-slot="back-to-top"][data-visible="false"]')
        ->toContain('transition: none !important')
        ->not->toContain('[data-slot="back-to-top"] { @apply transition-none; }')
        ->not->toContain('motion-reduce:transition-none');
})->with('design presets');

it('uses the pre-connect color scheme mode to avoid toggle icon flicker', function () {
    $css = File::get(__DIR__.'/../../resources/css/structural.css');

    expect($css)
        ->toContain('html[data-color-scheme-mode="system"] [data-slot="color-scheme-toggle"][data-color-scheme-modes-value~="system"] [data-mode-icon="system"]')
        ->toContain('html[data-color-scheme-mode="light"] [data-slot="color-scheme-toggle"] [data-scheme-icon="light"]')
        ->toContain('html[data-color-scheme-mode="dark"] [data-slot="color-scheme-toggle"] [data-scheme-icon="dark"]')
        ->toContain('html:not([data-color-scheme-mode]) [data-slot="color-scheme-toggle"][data-mode="system"][data-color-scheme-modes-value~="system"] [data-mode-icon="system"]');
});

it('uses resolved icons when system is outside a color scheme toggle cycle', function () {
    $css = File::get(__DIR__.'/../../resources/css/structural.css');

    expect($css)
        ->toContain('html[data-color-scheme-mode="system"] [data-slot="color-scheme-toggle"][data-color-scheme-modes-value~="system"] [data-mode-icon="system"]')
        ->toContain('html[data-color-scheme-mode="system"][data-theme="light"] [data-slot="color-scheme-toggle"]:not([data-color-scheme-modes-value~="system"]) [data-scheme-icon="light"]')
        ->toContain('html[data-color-scheme-mode="system"][data-theme="dark"] [data-slot="color-scheme-toggle"]:not([data-color-scheme-modes-value~="system"]) [data-scheme-icon="dark"]')
        ->toContain('html:not([data-color-scheme-mode]) [data-slot="color-scheme-toggle"][data-mode="system"]:not([data-color-scheme-modes-value~="system"])[data-scheme="light"] [data-scheme-icon="light"]');
});

it('uses valid color interpolation syntax', function (string $preset) {
    expect(presetVisualCss($preset))->not->toMatch('/(?<!\[)color-mix\(in_oklch/');
})->with('design presets');

it('preserves existing @custom-variant rules', function () use ($variantsPath) {
    $css = file_get_contents($variantsPath);

    foreach (['turbo-preview', 'turbo-visit', 'form-busy', 'frame-busy', 'in-turbo-frame', 'in-remote-turbo-frame', 'modal', 'drawer', 'sheet', 'dark'] as $variant) {
        expect($css)->toContain("@custom-variant {$variant}");
    }
});

it('scopes Nova dark adjustments to the nearest explicit theme', function () {
    $css = presetVisualCss('nova');

    expect($css)
        ->toContain('@scope ([data-theme="dark"]) to ([data-theme="light"])')
        ->not->toMatch('/@apply[^;]*\bdark:/');
});

it('keeps the app css stub thin', function () use ($stubPath) {
    $css = file_get_contents($stubPath);

    expect($css)
        ->toContain('@import "tailwindcss"')
        ->toContain("@import '../../vendor/emaia/laravel-hotwire/resources/css/presets/nova.css'")
        ->toContain("/* @import '../../vendor/emaia/laravel-hotwire/resources/css/presets/bloom.css'; */")
        ->not->toContain('@source')
        ->not->toContain('resources/views/**/*.blade.php')
        ->not->toContain('src/Components/**/*.php')
        ->not->toContain('@theme inline')
        ->not->toContain(':root {');
});

// --- Shared preset contracts ---

it('safelists exactly the utilities applied at runtime', function () {
    $css = file_get_contents(dirname(__DIR__, 2).'/resources/css/structural.css');

    expect($css)->toContain('@source inline(');

    preg_match('/@source inline\("([^"]*)"\)/', $css, $match);
    $safelisted = preg_split('/\s+/', trim($match[1] ?? '')) ?: [];

    expect(array_diff($safelisted, runtimeAppliedClasses()))
        ->toBe([], 'Safelisted utilities that nothing applies at runtime. Utilities reached through @apply resolve at build time and must not be listed.')
        ->and(array_diff(runtimeAppliedClasses(), $safelisted))
        ->toBe([], 'Utilities applied at runtime but missing from @source inline(). Tailwind cannot see class names living in package JavaScript or Blade.');
});

it('rides transition-behavior inside the shorthand, never as its own declaration', function () {
    // Lightning CSS reorders declarations. A `transition` shorthand emitted after a standalone
    // `transition-behavior` resets it to normal, and the Accordion then snaps shut instead of
    // collapsing — the source order looks correct and the built stylesheet is wrong.
    $stylesheets = [
        'structural.css' => file_get_contents(dirname(__DIR__, 2).'/resources/css/structural.css'),
    ];

    foreach (app(CssPresetFiles::class)->names() as $preset) {
        foreach (app(CssPresetFiles::class)->source($preset)->visualStylesheets() as $index => $css) {
            $stylesheets["{$preset} visual source {$index}"] = $css;
        }
    }

    foreach ($stylesheets as $name => $css) {
        expect($css)->not->toContain('transition-behavior:', "{$name} declares transition-behavior on its own line.");
    }
});

it('keeps reduced motion suppression out of preset modules', function (string $preset) {
    $violations = presetReducedMotionViolations(presetModuleRules($preset));

    expect($violations)->toBe([], "Preset [{$preset}] modules suppress reduced motion instead of inheriting the structural foundation.");
})->with('design presets');

it('keeps Presence motion kill switches out of preset modules', function (string $preset) {
    $violations = presetPresenceViolations(presetModuleRules($preset));

    expect($violations)->toBe([], "Preset [{$preset}] modules implement Presence kill switches instead of inheriting the structural foundation.");
})->with('design presets');

it('detects preset-owned reduced motion declarations', function (string $css) {
    expect(presetReducedMotionViolations(presetFixtureRules($css)))->not->toBeEmpty();
})->with([
    'Tailwind transition none' => ['@media (prefers-reduced-motion: reduce) { .fixture { @apply transition-none; } }'],
    'Tailwind animation none' => ['@media (prefers-reduced-motion: reduce) { .fixture { @apply animate-none; } }'],
    'native zero transition duration' => ['@media (prefers-reduced-motion: reduce) { .fixture { transition-duration: 0s; } }'],
    'native zero animation duration' => ['@media (prefers-reduced-motion: reduce) { .fixture { animation-duration: 0ms; } }'],
    'native nonzero reduced transition' => ['@media (prefers-reduced-motion: reduce) { .fixture { transition: opacity 150ms ease; } }'],
    'Tailwind motion variant' => ['.fixture { @apply motion-reduce:transition-none; }'],
    'nested Tailwind motion variant' => ['.fixture { @apply md:motion-reduce:animate-none; }'],
    'Tailwind reduced variant block' => ['@variant motion-reduce { .fixture { @apply transition-opacity duration-150; } }'],
]);

it('allows non-motion reduced fallbacks and ordinary preset motion', function (string $css) {
    expect(presetReducedMotionViolations(presetFixtureRules($css)))->toBe([]);
})->with([
    'legibility fallback' => ['@media (prefers-reduced-motion: reduce) { .fixture { color: inherit; background-image: none; } }'],
    'no preference media' => ['@media (prefers-reduced-motion: no-preference) { .fixture { transition: opacity 150ms; } }'],
    'ordinary transition' => ['.fixture { transition: opacity 150ms; }'],
    'structural custom property' => ['.fixture { --reveal-animation: none; }'],
    'non-motion reduced utility' => ['.fixture { @apply motion-reduce:opacity-100; }'],
]);

it('detects quoted, unquoted and Tailwind Presence kill switches', function (string $css) {
    expect(presetPresenceViolations(presetFixtureRules($css)))->not->toBeEmpty();
})->with([
    'double quoted motion' => ['[data-motion="none"] { transition: none; }'],
    'single quoted motion' => ["[data-motion='none'] { transition: none; }"],
    'unquoted motion' => ['[data-motion=none] { transition: none; }'],
    'spaced presence' => ['[data-presence = "instant"] { animation: none; }'],
    'scoped presence' => ['@scope ([data-presence=instant]) { .fixture { opacity: 1; } }'],
    'Tailwind motion attribute variant' => ['.fixture { @apply data-[motion=none]:transition-none; }'],
    'Tailwind presence attribute variant' => ['.fixture { @apply data-[presence=instant]:animate-none; }'],
]);

it('allows ordinary Presence states and similar values', function (string $css) {
    expect(presetPresenceViolations(presetFixtureRules($css)))->toBe([]);
})->with([
    'default motion' => ['[data-motion="default"] { transition: opacity 150ms; }'],
    'leaving presence' => ['[data-presence="leaving"] { opacity: 0; }'],
    'similar value' => ['[data-motion="nonetheless"] { opacity: 1; }'],
    'quoted content' => ['.fixture::before { content: "[data-motion=none]"; }'],
]);

it('keeps the Accordion collapse in the structural stylesheet', function () {
    // Mechanics, not looks: a preset left to restate these would ship an accordion that snaps shut.
    $css = file_get_contents(dirname(__DIR__, 2).'/resources/css/structural.css');

    expect($css)
        ->toContain('@supports selector(::details-content)')
        ->toContain('[data-slot="accordion-item"]::details-content')
        ->toContain('block-size: 0')
        ->toContain('overflow: hidden')
        ->toContain('[data-slot="accordion-item"][open]::details-content')
        ->toMatch('/transition:[^;]*content-visibility[^;]*allow-discrete;/')
        ->toContain('block-size: calc-size(auto, size)');
});

it('keeps preset-independent component mechanics in the structural stylesheet', function () {
    $structural = file_get_contents(dirname(__DIR__, 2).'/resources/css/structural.css');
    $visual = presetVisualCss('nova');

    expect($structural)
        ->toContain('[data-slot="aspect-ratio"]')
        ->toContain('aspect-ratio: var(--ratio)')
        ->toContain('[data-slot="sticky"][data-side="top"]')
        ->toContain('inset-block-start: var(--sticky-offset)')
        ->toContain('@keyframes hotwire-reveal-rise')
        ->toContain('@keyframes hotwire-reveal-flat')
        ->toContain('@keyframes hotwire-reveal-fade')
        ->toContain('[data-motion="flat"]')
        ->toContain('[data-motion="fade"]')
        ->toContain('[data-hotwire-top-layer][popover]:is([data-slot="modal-overlay"]')
        ->toContain('[data-hotwire-top-layer][popover]:is([data-slot="dropdown-menu"]')
        ->toContain('[data-slot="video-embed"]')
        ->toContain('aspect-ratio: var(--video-embed-aspect-ratio, 16 / 9)')
        ->toContain('[data-slot="video-embed-frame"]')
        ->and($visual)
        ->not->toContain('[data-slot="aspect-ratio"]')
        ->not->toContain('@keyframes hotwire-reveal-')
        ->not->toContain('[data-hotwire-top-layer]');
});

it('provides the stable input root box independently of search cancel rules', function () {
    $structural = File::get(__DIR__.'/../../resources/css/structural.css');

    expect(presetDeclaration($structural, '[data-slot="input-wrapper"]'))
        ->toContain('display: block')
        ->toContain('position: relative')
        ->toContain('min-inline-size: 0')
        ->toContain('inline-size: 100%');
});

it('renders Turbo Frames as block-level containers from the structural stylesheet', function () {
    $structural = file_get_contents(dirname(__DIR__, 2).'/resources/css/structural.css');

    expect(presetDeclaration($structural, 'turbo-frame'))->toContain('display: block');
});

it('uses a semantic backdrop token instead of a raw utility color', function (string $preset) use ($tokensPath) {
    $visual = presetVisualCss($preset);
    $selectors = [
        '[data-slot="modal-backdrop"], [data-slot="alert-dialog-backdrop"]',
        '[data-slot="drawer-backdrop"]',
        '[data-slot="sheet-backdrop"]',
        '[data-slot="sidebar-backdrop"]',
    ];

    expect(file_get_contents($tokensPath))
        ->toContain('--color-backdrop: var(--backdrop)')
        ->toContain('--backdrop: oklch(0 0 0 / 10%)');

    foreach ($selectors as $selector) {
        expect(presetDeclaration($visual, $selector))
            ->toContain('bg-backdrop')
            ->not->toContain('bg-black/10');
    }
})->with('design presets');

it('keeps alternate-media control states in an overridable shared layer', function () {
    $structural = file_get_contents(dirname(__DIR__, 2).'/resources/css/structural.css');
    $slider = presetVisualCss('nova');

    expect($structural)
        ->toContain('@layer hotwire-accessibility')
        ->toContain('@media (forced-colors: active)')
        ->toContain('@media print')
        ->toContain('[data-checkable="true"]')
        ->toContain('[data-slot="switch"]')
        ->toContain('[data-slot="slider"]')
        ->toContain('[data-slot="multi-select-indicator"]')
        ->toContain('[data-slot="progress-indicator"]')
        ->toContain('appearance: auto')
        ->toContain('forced-color-adjust: none')
        ->and($slider)->not->toContain('@media (forced-colors: active)');
});

it('leaves the runtime safelist to the structural stylesheet', function (string $preset) {
    // A preset restating it snapshots the list, and goes stale the next time a controller applies one.
    expect(file_get_contents(app(CssPresetFiles::class)->path($preset)))
        ->not->toContain('@source inline(')
        ->toContain('@import "../foundation.css";');
})->with('design presets');

/**
 * Utility classes the package applies at runtime, from strings Tailwind's scanner never reads:
 * JavaScript literals and Stimulus Classes API values declared in package Blade. State hooks are
 * excluded — the package toggles them for CSS to target, so Tailwind must never generate them, and
 * adding to that list asserts a new runtime class needs no utility behind it.
 *
 * @return string[]
 */
function runtimeAppliedClasses(): array
{
    $stateHooks = [];
    $root = dirname(__DIR__, 2);
    $classes = [];

    foreach (File::allFiles($root.'/resources/js') as $file) {
        if (! in_array($file->getExtension(), ['js', 'ts'], true)) {
            continue;
        }

        preg_match_all('/classList\.(?:add|remove|toggle)\(\s*["\']([^"\']+)["\']/', $file->getContents(), $matches);
        $classes = [...$classes, ...$matches[1]];
    }

    foreach (File::allFiles($root.'/resources/views') as $file) {
        preg_match_all('/data-[a-z-]+-class["\']?\s*(?:=>|=)\s*["\']([^"\']+)["\']/', $file->getContents(), $matches);
        $classes = [...$classes, ...$matches[1]];
    }

    $classes = array_diff(array_unique($classes), $stateHooks);

    sort($classes);

    return array_values($classes);
}

it('keeps closed floating surfaces renderable until Presence hides them', function (string $preset) {
    $css = presetVisualCss($preset);

    expect($css)
        ->toContain('[data-slot="multi-select-content"])[data-state="closed"]')
        ->toContain('[data-state="open"]')
        ->not->toMatch('/\[data-state="closed"\][^{]*\{[^}]*\b(?:display:\s*none|@apply[^;}]*\bhidden\b)/s');
})->with('design presets');

it('uses structural pre-connect and resolved color scheme hooks', function () {
    $css = File::get(__DIR__.'/../../resources/css/structural.css');

    expect($css)
        ->toContain('html[data-color-scheme-mode="system"]')
        ->toContain('html[data-color-scheme-mode="light"]')
        ->toContain('html[data-color-scheme-mode="dark"]')
        ->toContain('html:not([data-color-scheme-mode])')
        ->toContain('[data-mode-icon="system"]')
        ->toContain('[data-scheme-icon="light"]')
        ->toContain('[data-scheme-icon="dark"]');
});

it('keeps file upload state and bare dropzone contracts', function (string $preset) {
    $css = presetVisualCss($preset);

    expect($css)
        ->toContain('[data-file-upload-dropzone-variant="bare"]')
        ->toContain('[data-dragging="true"]')
        ->toContain('[aria-invalid="true"]')
        ->toContain('[data-state="error"]')
        ->toContain('[data-upload-state="error"]')
        ->toContain('[data-slot="file-upload-image-preview"]:not([hidden])')
        ->toContain('[data-loading="true"]');
})->with('design presets');

it('keeps sidebar icon collapse responsive and labels in layout flow', function (string $preset) {
    $css = presetVisualCss($preset);

    expect($css)
        ->toContain('[data-slot="sidebar"][data-collapsible="icon"] [data-slot="sidebar-menu-button"] { @apply md:')
        ->toContain('[data-slot="sidebar-menu-button"] > span:not([data-slot="avatar"])')
        ->not->toMatch('/\[data-slot="sidebar-menu-button"\] > span:not\([^}]+@apply[^;}]*(?:sr-only|opacity-0)/s');
})->with('design presets');

it('drives native slider tracks from the controller value', function (string $preset) {
    $css = presetVisualCss($preset);

    expect($css)
        ->toContain('[data-orientation="horizontal"]::-webkit-slider-runnable-track')
        ->toContain('[data-orientation="horizontal"]:where(:dir(rtl), [dir="rtl"], [dir="rtl"] *)::-webkit-slider-runnable-track')
        ->not->toContain('[data-orientation="horizontal"]:dir(rtl)::-webkit-slider-runnable-track')
        ->toContain('[data-orientation="vertical"]::-webkit-slider-runnable-track')
        ->toContain('var(--slider-value)')
        ->not->toContain('::-webkit-slider-thumb { margin-top:')
        ->not->toContain('[data-slot="slider"]:hover::-webkit-slider-thumb')
        ->not->toContain('[data-slot="slider"]:hover::-moz-range-thumb');
})->with('design presets');

it('gives every custom property in the toast transform a fallback', function () {
    // An unresolved var() invalidates the whole calc, the transform collapses to identity, and the
    // moment the value lands the browser transitions away from that identity — the entry animation
    // silently degrades to a fade. The manager sets these properties after the element is attached,
    // so there is always a frame where they are missing.
    $css = File::get(__DIR__.'/../../resources/css/structural.css');

    preg_match_all('/transform:\s*(.+?);/s', $css, $matches);
    $toastTransforms = array_filter(
        $matches[1],
        fn (string $declaration): bool => str_contains($declaration, '--toast-'),
    );

    expect($toastTransforms)->not->toBeEmpty();

    foreach ($toastTransforms as $declaration) {
        preg_match_all('/var\(\s*(--[a-z-]+)\s*([,)])/', $declaration, $vars, PREG_SET_ORDER);

        foreach ($vars as [, $name, $terminator]) {
            expect($terminator)->toBe(
                ',',
                "var($name) in the toast transform has no fallback",
            );
        }
    }
});

it('keeps the toaster viewport eligible for top-layer stacking from the structural stylesheet', function () {
    // The viewport is mechanics, not appearance: a preset restyles the toast surface, never where
    // the stack lives or whether it clears the UA popover box.
    $css = file_get_contents(__DIR__.'/../../resources/css/structural.css');

    expect($css)
        ->toContain('[data-hotwire-top-layer][popover][data-slot="toaster"]')
        ->toContain('pointer-events: none');
});

it('keeps clear input visibility in the foundation without prescribing its visual geometry', function (string $preset) {
    $declaration = presetDeclaration(presetVisualCss($preset), '[data-slot="clear-input-button"]');
    $structural = File::get(__DIR__.'/../../resources/css/structural.css');
    $wrapper = presetDeclaration($structural, '[data-slot="input-wrapper"]');

    expect($declaration)->not->toMatch('/\bhidden\b/');
    expect($structural)
        ->toContain('[data-clear-input-filled]:focus + :is([data-slot="clear-input-button"], [data-clear-input-target~="clearButton"])')
        ->toContain('[data-clear-input-filled]:hover + :is([data-slot="clear-input-button"], [data-clear-input-target~="clearButton"])')
        ->toContain('display: var(--clear-input-button-display, revert) !important')
        ->not->toContain('clear-input--touched');
    expect(presetDeclaration($structural, ':is([data-slot="clear-input-button"], [data-clear-input-target~="clearButton"])[data-state="hidden"]'))
        ->toContain('display: none !important');
    expect($wrapper)
        ->toContain('position: relative')
        ->not->toContain('padding-inline-end')
        ->not->toContain('inset-inline-end');
})->with('design presets');

it('replaces native search clearing only when the custom control is present', function () {
    $structural = File::get(__DIR__.'/../../resources/css/structural.css');

    expect(presetDeclaration($structural, '[data-slot="input-wrapper"][data-clearable="true"] > input[type="search"][data-clear-input-filled]::-webkit-search-cancel-button'))
        ->toContain('display: none');
});

it('styles generated rich text DOM through granular hooks', function (string $preset) {
    $css = presetVisualCss($preset);

    expect($css)
        ->toContain('[data-slot="rich-text"]')
        ->toContain('.ProseMirror:focus-visible')
        ->toContain('[data-slot="rich-text-toolbar-button"]')
        ->toContain('[data-slot="rich-text-editor"] .ProseMirror')
        ->toContain('p.is-editor-empty:first-child::before')
        ->toContain('aria-pressed:')
        ->toContain('data-[active=true]:');
})->with('design presets');

it('uses Floating UI geometry tokens instead of css-only offsets', function (string $preset) {
    $css = presetVisualCss($preset);

    foreach (['--available-height', '--anchor-width', '--transform-origin'] as $token) {
        expect($css)->toContain($token);
    }

    expect($css)
        ->not->toContain('[data-slot="dropdown-menu"] { @apply absolute')
        ->not->toContain('slide-in-from');
})->with('design presets');

it('drives floating presence from semantic state and motion hooks', function (string $preset) {
    $css = File::get(__DIR__.'/../../resources/css/presets/'.$preset.'/floating-presence.css');
    $structural = File::get(__DIR__.'/../../resources/css/structural.css');

    expect($css)
        ->toContain('[data-state="closed"]')
        ->toContain('[data-state="open"]')
        ->not->toContain('[data-motion="none"]')
        ->not->toContain('[data-presence="instant"]')
        ->not->toContain('@media (prefers-reduced-motion: reduce)')
        ->and($structural)
        ->toContain('[data-motion="none"]')
        ->toContain('[data-presence="instant"]');
})->with('design presets');

it('drives overlay motion from semantic presence state', function (string $preset) {
    $css = presetVisualCss($preset);

    expect($css)
        ->toContain('[data-slot="modal-overlay"][data-state="open"]')
        ->toContain('[data-slot="alert-dialog-overlay"][data-state="open"]')
        ->toContain('[data-slot="drawer-overlay"][data-state="closed"]')
        ->toContain('[data-slot="sheet-overlay"][data-state="closed"]')
        ->toContain('[data-slot="sidebar"][data-mobile-state="closed"]')
        ->toContain('[data-presence="leaving"]')
        ->not->toContain('data-modal-dialog-hidden-class')
        ->not->toContain('data-drawer-dialog-hidden-class');
})->with('design presets');

it('keeps overlay and component reduced motion suppression in the structural foundation', function () {
    $structural = File::get(__DIR__.'/../../resources/css/structural.css');

    expect($structural)
        ->toContain('[data-slot="modal-overlay"]')
        ->toContain('[data-slot="modal-positioner"]')
        ->toContain('[data-slot="read-more-trigger-icon"]')
        ->toContain('[data-slot="toast-content"]')
        ->toContain('[data-shimmer="true"]')
        ->toContain('transition: none !important')
        ->toContain('animation: none !important');
});

it('keeps Reveal routing structural while Nova owns its offsets and blur', function () {
    $structural = File::get(__DIR__.'/../../resources/css/structural.css');
    $visual = File::get(__DIR__.'/../../resources/css/presets/nova/reveal-surfaces.css');

    expect($structural)
        ->toContain('[data-motion="flat"]')
        ->toContain('--reveal-animation: hotwire-reveal-flat')
        ->toContain('[data-motion="fade"]')
        ->toContain('--reveal-animation: hotwire-reveal-fade')
        ->and($visual)
        ->toContain('--reveal-blur: 6px')
        ->toContain('--reveal-shift: 0.75rem')
        ->not->toContain('[data-motion="flat"]')
        ->not->toContain('[data-motion="fade"]');
});

it('keeps responsive Video Embed geometry structural and its appearance in Nova', function () {
    $structural = File::get(__DIR__.'/../../resources/css/structural.css');
    $visual = File::get(__DIR__.'/../../resources/css/presets/nova/video-embed.css');

    expect(presetDeclaration($structural, '[data-slot="video-embed"]'))
        ->toContain('aspect-ratio: var(--video-embed-aspect-ratio, 16 / 9)')
        ->toContain('width: 100%')
        ->toContain('overflow: hidden')
        ->and(presetDeclaration($structural, '[data-slot="video-embed-frame"]'))
        ->toContain('width: 100%')
        ->toContain('height: 100%')
        ->and($visual)
        ->toContain('my-5')
        ->toContain('rounded-lg')
        ->toContain('bg-muted')
        ->toContain('border-0')
        ->not->toContain('aspect-video')
        ->not->toContain('size-full');
});

it('keeps Text Shimmer legible and gives Toaster a zero-motion fallback', function (string $preset) {
    $structural = File::get(__DIR__.'/../../resources/css/structural.css');
    $shimmer = File::get(__DIR__."/../../resources/css/presets/{$preset}/text-shimmer.css");
    $toaster = File::get(__DIR__."/../../resources/css/presets/{$preset}/toaster.css");

    expect($structural)
        ->toContain('[data-shimmer="true"]')
        ->toContain('[data-slot="toast-content"]')
        ->toContain('animation: none !important')
        ->toContain('transition: none !important')
        ->toContain('color: inherit')
        ->toContain('background-image: none')
        ->and($shimmer)
        ->not->toContain('color: inherit')
        ->not->toContain('background-image: none')
        ->not->toContain('animation: none')
        ->not->toContain('@media (prefers-reduced-motion: reduce)')
        ->and($toaster)
        ->not->toContain('@media (prefers-reduced-motion: reduce)');
})->with('design presets');

it('keeps multi-select state selectors aligned with controller output', function (string $preset) {
    $css = presetVisualCss($preset);

    expect($css)
        ->toContain('[data-slot="multi-select-content"]')
        ->toContain('[data-slot="multi-select-option"][data-selected="true"]')
        ->toContain('[data-slot="multi-select-select-all"][data-selected="true"]')
        ->toContain('[data-slot="multi-select-select-all"][data-indeterminate="true"]')
        ->toContain('[data-slot="multi-select-indicator"]');
})->with('design presets');

it('styles contextual icon roles without requiring the generic Icon slot', function (string $preset) {
    $css = presetVisualCss($preset);
    $alert = presetDeclaration($css, '[data-slot="alert"]');
    $itemIcon = presetDeclaration($css, '[data-slot="item-media"][data-variant="icon"]');

    expect($css)
        ->toContain('[data-slot="alert-icon"]')
        ->toContain('[data-slot="dropdown-trigger-icon"]')
        ->and($alert)
        ->toContain('data-slot=alert-icon')
        ->not->toContain('data-slot=icon')
        ->and($itemIcon)
        ->toContain('[&>svg]')
        ->not->toContain('data-slot=icon');
})->with('design presets');

it('preserves component custom-property contracts', function (string $preset) {
    $css = presetVisualCss($preset);
    $structural = File::get(__DIR__.'/../../resources/css/structural.css');

    expect($css)
        ->toContain('[data-slot="progress-indicator"]')
        ->toContain('width: var(--progress-value)')
        ->and($structural)
        ->toContain('[data-slot="aspect-ratio"]')
        ->toContain('aspect-ratio: var(--ratio)')
        ->toContain('[data-slot="sticky"][data-side="top"]')
        ->toContain('var(--sticky-offset)');
})->with('design presets');

// --- Known bug guards ---

it('keeps Tailwind arbitrary-value underscores out of raw preset CSS', function (string $preset) {
    $source = app(CssPresetFiles::class)->source($preset);
    $violations = [];

    foreach ($source->visualStylesheets() as $index => $css) {
        foreach (app(CssInterpolationSyntax::class)->invalidDeclarations($css) as $violation) {
            $violations[] = $source->visualStylesheetPaths()[$index].': '.$violation['declaration'];
        }
    }

    expect($violations)->toBe([], "Preset [{$preset}] uses Tailwind arbitrary-value underscores in raw CSS.");
})->with('design presets');

it('does not reintroduce known clipping, stacking, sizing or marker bugs', function (string $preset) {
    $css = presetVisualCss($preset);
    $avatar = presetDeclaration($css, '[data-slot="avatar"]');
    $avatarImage = presetDeclaration($css, '[data-slot="avatar-image"]');
    $itemIcon = presetDeclaration($css, '[data-slot="item-media"][data-variant="icon"]');
    $itemDefault = presetDeclaration($css, '[data-slot="item-media"][data-variant="default"]');
    $spinner = presetDeclaration($css, '[data-slot="spinner"]');

    expect($avatar)->not->toContain('overflow-hidden')
        ->and($avatarImage)->not->toMatch('/\bz-\d+/')
        ->and($itemIcon)->not->toContain('size-8')->not->toContain('border-border')->not->toContain('bg-background')
        ->and($itemDefault)->not->toMatch('/\bsize-/')
        ->and($spinner)->not->toMatch('/\btext-[^\s;]+/')
        ->and($css)->not->toContain('container-type: inline-size')
        ->not->toContain('@container field-group')
        ->not->toMatch('/@apply[^;]*\bgroup\b/');
})->with('design presets');

it('keeps input-group focus and addon layout owned by the group', function (string $preset) {
    $css = presetVisualCss($preset);
    $inlineStart = presetDeclaration($css, '[data-slot="input-group-addon"][data-align="inline-start"]');
    $inlineEnd = presetDeclaration($css, '[data-slot="input-group-addon"][data-align="inline-end"]');

    expect($inlineStart)->not->toContain('absolute')
        ->and($inlineEnd)->not->toContain('absolute')
        ->and($css)->toContain('focus-visible:ring-0')
        ->not->toContain('[data-slot="input-group-control"] { @apply pl-8')
        ->not->toContain('[data-slot="input-group-control"] { @apply pr-8');
})->with('design presets');

it('uses physical inline CSS only for documented physical contracts', function (string $preset) {
    $css = presetVisualCss($preset);
    $structural = File::get(__DIR__.'/../../resources/css/structural.css');
    $physical = physicalInlineUtilities($css);
    $rightRadius = collect($physical)->first(fn (array $occurrence): bool => $occurrence['selector'] === '[data-slot="drawer-popup"][data-direction="right"]'
        && str_starts_with($occurrence['utility'], 'rounded-l-'))['utility'] ?? null;
    $leftRadius = collect($physical)->first(fn (array $occurrence): bool => $occurrence['selector'] === '[data-slot="drawer-popup"][data-direction="left"]'
        && str_starts_with($occurrence['utility'], 'rounded-r-'))['utility'] ?? null;

    expect($rightRadius)->not->toBeNull()
        ->and($leftRadius)->not->toBeNull();

    $allowed = [
        '[data-slot="carousel"][data-carousel-axis="y"] > :is([data-slot="carousel-prev-button"], [data-slot="carousel-next-button"])' => ['left-1/2', '-translate-x-1/2'],
        '[data-slot="sheet-overlay"][data-state="closed"] > [data-slot="sheet-content"][data-side="right"]' => ['translate-x-10'],
        '[data-slot="sheet-overlay"][data-state="closed"] > [data-slot="sheet-content"][data-side="left"]' => ['-translate-x-10'],
        '[data-slot="sheet-overlay"][data-state="open"] > [data-slot="sheet-content"]' => ['translate-x-0'],
        '[data-slot="sheet-content"][data-side="right"]' => ['right-0', 'border-l'],
        '[data-slot="sheet-content"][data-side="left"]' => ['left-0', 'border-r'],
        '[data-slot="drawer-overlay"][data-state="closed"] > [data-slot="drawer-popup"][data-direction="right"]' => ['translate-x-full'],
        '[data-slot="drawer-overlay"][data-state="closed"] > [data-slot="drawer-popup"][data-direction="left"]' => ['-translate-x-full'],
        '[data-slot="drawer-overlay"][data-state="open"] > [data-slot="drawer-popup"]' => ['translate-x-0'],
        '[data-slot="drawer-popup"][data-direction="right"]' => ['right-0', $rightRadius, 'border-l'],
        '[data-slot="drawer-popup"][data-direction="left"]' => ['left-0', $leftRadius, 'border-r'],
        '[data-slot="sidebar"][data-variant="sidebar"][data-side="left"] [data-slot="sidebar-container"]' => ['border-r'],
        '[data-slot="sidebar"][data-variant="sidebar"][data-side="right"] [data-slot="sidebar-container"]' => ['border-l'],
        '[data-slot="sidebar"][data-variant="inset"][data-side="left"] ~ [data-slot="sidebar-inset"]' => ['ml-0'],
        '[data-slot="sidebar"][data-variant="inset"][data-side="right"] ~ [data-slot="sidebar-inset"]' => ['mr-0'],
        '[data-slot="sidebar-rail"]' => ['left-1/2', '-translate-x-1/2'],
        '[data-slot="sidebar"][data-side="left"] [data-slot="sidebar-rail"]' => ['-right-4'],
        '[data-slot="sidebar"][data-side="right"] [data-slot="sidebar-rail"]' => ['left-0'],
        '[data-slot="sidebar"][data-collapsible="offcanvas"] [data-slot="sidebar-rail"]' => ['left-full', 'translate-x-0'],
        '[data-slot="sidebar-menu-sub"]' => ['translate-x-px', '-translate-x-px'],
        '[data-slot="sidebar-menu-sub-button"]' => ['-translate-x-px', 'translate-x-px'],
        '[data-slot="sidebar"][data-mobile-state] > [data-slot="sidebar-container"][data-side="left"]' => ['left-0'],
        '[data-slot="sidebar"][data-mobile-state] > [data-slot="sidebar-container"][data-side="right"]' => ['right-0'],
        '[data-slot="sidebar"][data-mobile-state="closed"] > [data-slot="sidebar-container"][data-side="left"]' => ['-translate-x-full'],
        '[data-slot="sidebar"][data-mobile-state="closed"] > [data-slot="sidebar-container"][data-side="right"]' => ['translate-x-full'],
        '[data-slot="sidebar"][data-mobile-state="open"] > [data-slot="sidebar-container"]' => ['translate-x-0'],
        ':is([data-slot="dropdown-menu"], [data-slot="tooltip"], [data-slot="hover-card-content"], [data-slot="popover-content"], [data-slot="multi-select-content"])[data-state="closed"][data-side="left"]' => ['translate-x-2'],
        ':is([data-slot="dropdown-menu"], [data-slot="tooltip"], [data-slot="hover-card-content"], [data-slot="popover-content"], [data-slot="multi-select-content"])[data-state="closed"][data-side="right"]' => ['-translate-x-2'],
        ':is([data-slot="dropdown-menu"], [data-slot="tooltip"], [data-slot="hover-card-content"], [data-slot="popover-content"], [data-slot="multi-select-content"])[data-state="open"]' => ['translate-x-0'],
        // Leaflet places tooltips on a physical side and does not mirror them for right-to-left text.
        '[data-slot="map"].leaflet-container .leaflet-tooltip-left::before' => ['border-l-popover'],
        '[data-slot="map"].leaflet-container .leaflet-tooltip-right::before' => ['border-r-popover'],
    ];
    $unexpected = collect($physical)
        ->reject(fn (array $occurrence): bool => in_array(
            $occurrence['utility'],
            $allowed[$occurrence['selector']] ?? [],
            true,
        ))
        ->map(fn (array $occurrence): string => "{$occurrence['selector']} uses {$occurrence['utility']}")
        ->values()
        ->all();
    $missingAllowed = collect($allowed)
        ->flatMap(fn (array $utilities, string $selector): array => array_map(
            fn (string $utility): array => ['selector' => $selector, 'utility' => $utility],
            $utilities,
        ))
        ->reject(fn (array $occurrence): bool => in_array($occurrence, $physical, true))
        ->values()
        ->all();
    $structuralPhysical = physicalInlineDeclarations($structural);
    $structuralAllowed = [
        // Floating UI reports physical coordinates; the slide sign is already resolved from the reading direction.
        '[data-slot="navigation-menu-viewport"]' => ['left: var(--navigation-menu-viewport-x, 0px)'],
        'from' => ['transform: translateX(var(--navigation-menu-motion-x))'],
        ':where([data-slot="sidebar-container"][data-side="left"])' => ['left: 0'],
        ':where([data-slot="sidebar-container"][data-side="right"])' => ['right: 0'],
        ':where([data-slot="sidebar"][data-collapsible="offcanvas"] > [data-slot="sidebar-container"][data-side="left"])' => ['left: calc(var(--sidebar-width) * -1)'],
        ':where([data-slot="sidebar"][data-collapsible="offcanvas"] > [data-slot="sidebar-container"][data-side="right"])' => ['right: calc(var(--sidebar-width) * -1)'],
        '[data-slot="side-panel-trigger"]' => [
            'left: var(--side-panel-trigger-left)',
            'right: var(--side-panel-trigger-right)',
            'transform: translateX(var(--side-panel-trigger-shift))',
        ],
        '[data-slot="side-panel"][data-side="left"]::before' => [
            'left: var(--side-panel-rail-position)',
            'transform: translateX(-50%)',
        ],
        '[data-slot="side-panel"][data-side="right"]::before' => [
            'right: var(--side-panel-rail-position)',
            'transform: translateX(50%)',
        ],
        '[data-slot="toast"][data-position$="-center"]' => ['translate: -50% 0'],
        // Image coordinates describe physical pixels, not reading-direction offsets.
        '[data-slot="image-viewer-image"]' => ['transform: translate(var(--image-viewer-x), var(--image-viewer-y)) scale(var(--image-viewer-flip-x, 1), var(--image-viewer-flip-y, 1)) rotate(var(--image-viewer-rotation, 0deg))'],
        // Vertical arrow centering does not move along the reading direction.
        '[data-slot="image-viewer-arrow"]' => ['translate: 0 -50%'],
        '[data-slot="toast"][data-position$="-center"]:where(:dir(rtl), [dir="rtl"], [dir="rtl"] *)' => ['translate: 50% 0'],
    ];
    $unexpectedStructural = collect($structuralPhysical)
        ->reject(fn (array $occurrence): bool => in_array(
            $occurrence['declaration'],
            $structuralAllowed[$occurrence['selector']] ?? [],
            true,
        ))
        ->map(fn (array $occurrence): string => "{$occurrence['selector']} uses {$occurrence['declaration']}")
        ->values()
        ->all();
    $missingStructural = collect($structuralAllowed)
        ->flatMap(fn (array $declarations, string $selector): array => array_map(
            fn (string $declaration): array => ['selector' => $selector, 'declaration' => $declaration],
            $declarations,
        ))
        ->reject(fn (array $occurrence): bool => in_array($occurrence, $structuralPhysical, true))
        ->values()
        ->all();
    $probe = physicalInlineUtilities(<<<'CSS'
        [data-slot="probe"] {
            @apply md:pr-2
                rtl:-translate-x-1
                rounded-tr-lg
                bg-left-top
                object-right
                md:[padding-right:1rem];
        }
        CSS);
    $raw = physicalInlineDeclarations($css);
    $rawProbe = physicalInlineDeclarations(<<<'CSS'
        [data-slot="probe"] {
            left: 0;
            padding-right: 1rem;
            transform: translateX(1rem);
            color: red;
        }
        CSS);

    expect($unexpected)->toBe([])
        ->and($missingAllowed)->toBe([])
        ->and($unexpectedStructural)->toBe([])
        ->and($missingStructural)->toBe([])
        ->and($probe)->toBe([
            ['selector' => '[data-slot="probe"]', 'utility' => 'pr-2'],
            ['selector' => '[data-slot="probe"]', 'utility' => '-translate-x-1'],
            ['selector' => '[data-slot="probe"]', 'utility' => 'rounded-tr-lg'],
            ['selector' => '[data-slot="probe"]', 'utility' => 'bg-left-top'],
            ['selector' => '[data-slot="probe"]', 'utility' => 'object-right'],
            ['selector' => '[data-slot="probe"]', 'utility' => '[padding-right:1rem]'],
        ])
        ->and($raw)->toHaveCount(5)
        ->toContain(['selector' => '[data-slot="switch"]::before', 'declaration' => 'transform: translateX(0)'])
        ->toContain(['selector' => '[data-slot="switch"]:checked::before', 'declaration' => 'transform: translateX(calc(100% - 2px))'])
        ->toContain(['selector' => '[data-slot="switch"]:where(:dir(rtl), [dir="rtl"], [dir="rtl"] *):checked::before', 'declaration' => 'transform: translateX(calc(-100% + 2px))'])
        ->toContain(['selector' => '[data-slot="slider"][data-orientation="horizontal"]::-webkit-slider-runnable-track', 'declaration' => 'background: linear-gradient(to right, var(--primary) 0 var(--slider-value), var(--muted) var(--slider-value) 100%)'])
        ->toContain(['selector' => '[data-slot="slider"][data-orientation="horizontal"]:where(:dir(rtl), [dir="rtl"], [dir="rtl"] *)::-webkit-slider-runnable-track', 'declaration' => 'background: linear-gradient(to left, var(--primary) 0 var(--slider-value), var(--muted) var(--slider-value) 100%)'])
        ->and($rawProbe)->toBe([
            ['selector' => '[data-slot="probe"]', 'declaration' => 'left: 0'],
            ['selector' => '[data-slot="probe"]', 'declaration' => 'padding-right: 1rem'],
            ['selector' => '[data-slot="probe"]', 'declaration' => 'transform: translateX(1rem)'],
        ])
        ->and($structural)
        ->toContain('margin-inline-start: calc(var(--carousel-slide-spacing, 0px) * -1)')
        ->toContain('padding-inline-start: var(--carousel-slide-spacing, 0px)')
        ->not->toContain('margin-left: calc(var(--carousel-slide-spacing, 0px) * -1)')
        ->not->toContain('padding-left: var(--carousel-slide-spacing, 0px)');
})->with('design presets');

function presetDeclaration(string $css, string $selector): string
{
    preg_match('/'.preg_quote($selector, '/').'\s*\{([^}]*)\}/s', $css, $matches);

    return $matches[1] ?? '';
}

/** @return list<array{path: string, chain: string[], declarations: string}> */
function presetModuleRules(string $preset): array
{
    $source = app(CssPresetFiles::class)->source($preset);
    $modulePaths = array_fill_keys($source->moduleStylesheetPaths(), true);
    $rules = new CssRules;
    $parsed = [];

    foreach ($source->visualStylesheetPaths() as $index => $path) {
        if (! isset($modulePaths[$path])) {
            continue;
        }

        $css = $rules->stripComments($source->visualStylesheets()[$index]);

        foreach ($rules->parse($css) as $rule) {
            $parsed[] = ['path' => $path, ...$rule];
        }
    }

    return $parsed;
}

/**
 * @param  list<array{path: string, chain: string[], declarations: string}>  $rules
 * @return string[]
 */
function presetReducedMotionViolations(array $rules): array
{
    $violations = [];

    foreach ($rules as $rule) {
        $reducedContext = collect($rule['chain'])->contains(
            fn (string $block): bool => preg_match('/^@media\b.*\(\s*prefers-reduced-motion\s*:\s*reduce\s*\)/i', $block) === 1
                || preg_match('/^@variant\s+motion-reduce\b/i', $block) === 1,
        );
        $nativeMotion = preg_match('/(?:^|;)\s*(?:animation|transition)(?:-[a-z-]+)?\s*:/i', $rule['declarations']) === 1;
        $tailwindMotion = false;

        preg_match_all('/@apply\s+([^;}]+)/i', $rule['declarations'], $applications);
        foreach ($applications[1] as $application) {
            foreach (preg_split('/\s+/', trim($application)) ?: [] as $utility) {
                $base = substr($utility, (strrpos($utility, ':') ?: -1) + 1);
                $isMotionUtility = preg_match('/^(?:animate|transition)(?:-|$)|^(?:duration|delay|ease)-/i', $base) === 1;

                if ($isMotionUtility && ($reducedContext || str_contains($utility, 'motion-reduce:'))) {
                    $tailwindMotion = true;
                    break 2;
                }
            }
        }

        if (($reducedContext && $nativeMotion) || $tailwindMotion) {
            $violations[] = $rule['path'].': '.end($rule['chain']);
        }
    }

    return $violations;
}

/**
 * @param  list<array{path: string, chain: string[], declarations: string}>  $rules
 * @return string[]
 */
function presetPresenceViolations(array $rules): array
{
    $violations = [];

    foreach ($rules as $rule) {
        $selector = (string) end($rule['chain']);
        $context = implode(' ', $rule['chain']);
        $presenceAttribute = '/\[\s*data-(?:motion\s*=\s*(?:"none"|\'none\'|none)|presence\s*=\s*(?:"instant"|\'instant\'|instant))\s*\]/i';
        $tailwindPresence = '/data-\[\s*(?:motion\s*=\s*(?:"none"|\'none\'|none)|presence\s*=\s*(?:"instant"|\'instant\'|instant))\s*\]:/i';

        if (preg_match($presenceAttribute, $context) === 1
            || preg_match($tailwindPresence, $rule['declarations']) === 1) {
            $violations[] = $rule['path'].': '.$selector;
        }
    }

    return $violations;
}

/** @return list<array{path: string, chain: string[], declarations: string}> */
function presetFixtureRules(string $css): array
{
    $rules = new CssRules;

    return array_map(
        fn (array $rule): array => ['path' => 'fixture.css', ...$rule],
        $rules->parse($rules->stripComments($css)),
    );
}

/**
 * @return array<int, array{selector: string, utility: string}>
 */
function physicalInlineUtilities(string $css): array
{
    $occurrences = [];
    $css = preg_replace('/\/\*.*?\*\//s', '', $css) ?? $css;

    preg_match_all('/([^{}]+)\{([^{}]*)\}/s', $css, $rules, PREG_SET_ORDER);
    foreach ($rules as $rule) {
        preg_match_all('/@apply\s+([^;}]+)/s', $rule[2], $declarations);

        foreach ($declarations[1] as $declaration) {
            foreach (preg_split('/\s+/', trim($declaration)) ?: [] as $token) {
                $utility = tailwindBaseUtility($token);
                $candidate = ltrim($utility, '-');

                if (! preg_match('/^(?:(?:left|right|ml|mr|pl|pr|scroll-ml|scroll-mr|scroll-pl|scroll-pr|translate-x)-|border-(?:l|r)(?:-|$)|rounded-(?:l|r|tl|tr|bl|br)(?:-|$)|origin-(?:left|right)$|(?:text|float|clear)-(?:left|right)$|(?:bg|object)-(?!\[)[a-z0-9-]*(?:left|right)[a-z0-9-]*$|\[(?:left|right|margin-(?:left|right)|padding-(?:left|right)|border-(?:left|right)(?:-(?:width|style|color))?|border-(?:top|bottom)-(?:left|right)-radius|transform-origin|background-position|object-position):)/', $candidate)) {
                    continue;
                }

                $occurrences[] = ['selector' => trim($rule[1]), 'utility' => $utility];
            }
        }
    }

    return $occurrences;
}

/**
 * @return array<int, array{selector: string, declaration: string}>
 */
function physicalInlineDeclarations(string $css): array
{
    $occurrences = [];
    $css = preg_replace('/\/\*.*?\*\//s', '', $css) ?? $css;

    preg_match_all('/([^{}]+)\{([^{}]*)\}/s', $css, $rules, PREG_SET_ORDER);
    foreach ($rules as $rule) {
        $declarations = preg_replace('/@apply\s+[^;}]+;?/s', '', $rule[2]) ?? $rule[2];
        preg_match_all('/(?:^|;)\s*([a-z-]+)\s*:\s*([^;]+)/', $declarations, $properties, PREG_SET_ORDER);

        foreach ($properties as $property) {
            $name = trim($property[1]);
            $value = trim($property[2]);
            $physicalProperty = preg_match('/^(?:left|right|margin-(?:left|right)|padding-(?:left|right)|border-(?:left|right)(?:-(?:width|style|color))?|border-(?:top|bottom)-(?:left|right)-radius)$/', $name);
            $physicalValue = match ($name) {
                'transform' => preg_match('/\btranslate(?:X)?\(/i', $value) === 1,
                'translate' => true,
                'background', 'background-image' => preg_match('/\blinear-gradient\(\s*to\s+(?:left|right)\b/i', $value) === 1,
                'transform-origin', 'background-position', 'object-position', 'text-align', 'float', 'clear' => preg_match('/\b(?:left|right)\b/', $value) === 1,
                default => false,
            };

            if (! $physicalProperty && ! $physicalValue) {
                continue;
            }

            $occurrences[] = [
                'selector' => trim($rule[1]),
                'declaration' => "$name: $value",
            ];
        }
    }

    return $occurrences;
}

function tailwindBaseUtility(string $token): string
{
    $squareDepth = 0;
    $roundDepth = 0;
    $separator = -1;

    for ($index = 0, $length = strlen($token); $index < $length; $index++) {
        match ($token[$index]) {
            '[' => $squareDepth++,
            ']' => $squareDepth--,
            '(' => $roundDepth++,
            ')' => $roundDepth--,
            ':' => $squareDepth === 0 && $roundDepth === 0 ? $separator = $index : null,
            default => null,
        };
    }

    return substr($token, $separator + 1);
}
