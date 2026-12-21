<?php

use Emaia\LaravelHotwire\Components\Button;
use Emaia\LaravelHotwire\Components\Card;
use Emaia\LaravelHotwire\Registry\HotwireRegistry;
use Emaia\LaravelHotwire\Support\CssCustomProperties;
use Emaia\LaravelHotwire\Support\CssPresetFiles;
use Emaia\LaravelHotwire\Support\CssRules;
use Emaia\LaravelHotwire\Support\CssSlots;
use Illuminate\Support\Facades\File;

dataset('slot catalog presets', fn () => collect(glob(__DIR__.'/../../resources/css/presets/*.css') ?: [])
    ->mapWithKeys(fn (string $path): array => [pathinfo($path, PATHINFO_FILENAME) => [pathinfo($path, PATHINFO_FILENAME)]])
    ->all());

it('declares slots on every component catalog entry', function () {
    foreach (HotwireRegistry::make()->components() as $key => $component) {
        expect($component->styling->slots)
            ->toBeArray("Component [{$key}] must declare its slots through its family contract or catalog entry.");
    }
});

it('only leaves infrastructure components without styling slots', function () {
    $slotless = collect(HotwireRegistry::make()->components())
        ->filter(fn ($component): bool => $component->styling->slots === [])
        ->keys()
        ->values()
        ->all();

    expect($slotless)->toEqualCanonicalizing([
        'color-scheme.script',
        'controller-preloads',
        'frame',
        'frame-or-page',
        'frame-or-page.frame',
        'frame-or-page.page',
        'meta',
        'meta.cache',
        'meta.color-scheme',
        'meta.csrf',
        'meta.prefetch',
        'meta.refresh',
        'meta.root',
        'meta.view-transition',
        'meta.visit-control',
    ]);
});

it('documents component styling hooks from the catalog', function () {
    $slotsByDoc = [];

    foreach (HotwireRegistry::make()->components() as $component) {
        $doc = $component->docs;

        if (! File::exists(__DIR__.'/../../'.$doc)) {
            continue;
        }

        $slots = array_keys($component->styling->slots);

        if ($slots === []) {
            continue;
        }

        $slotsByDoc[$doc] = array_values(array_unique([
            ...($slotsByDoc[$doc] ?? []),
            ...$slots,
        ]));
    }

    $offenders = [];

    foreach ($slotsByDoc as $doc => $slots) {
        $section = stylingHooksSection(File::get(__DIR__.'/../../'.$doc));

        if ($section === null) {
            $offenders[] = "{$doc}: no ## Styling hooks section";

            continue;
        }

        foreach ($slots as $slot) {
            if (! str_contains($section, "data-slot=\"{$slot}\"")) {
                $offenders[] = "{$doc}: {$slot}";
            }
        }
    }

    expect($offenders)->toBe([]);
});

it('rejects a styling hook documented outside its own section', function () {
    $doc = <<<'MD'
        # Widget

        Low-level markup can emit `data-slot="widget-icon"` directly.

        ## Styling hooks

        - `data-slot="widget"`

        ```md
        ## Example
        <span data-slot="example"></span>
        ```

        - `data-slot="widget-after-example"`

        ## Accessibility

        The trigger keeps `data-slot="widget-note"` announced.
        MD;

    expect(stylingHooksSection($doc))
        ->toContain('data-slot="widget"')
        ->toContain('data-slot="widget-after-example"')
        ->not->toContain('data-slot="widget-icon"')
        ->not->toContain('data-slot="widget-note"')
        ->and(stylingHooksSection('# Widget'))->toBeNull();
});

it('hydrates valid slot and preset attribute metadata', function () {
    $definitions = [
        ...array_values(HotwireRegistry::make()->components()),
        ...array_values(HotwireRegistry::make()->controllers()),
    ];

    foreach ($definitions as $definition) {
        expect($definition->styling->slots)->each->toBeIn(['visual', 'structural'])
            ->and(array_keys($definition->styling->slots))->each->toMatch('/^[a-z][a-z0-9-]*$/');
    }
});

it('keeps package registry styling claims unambiguous', function () {
    expect(registryStylingClaimConflicts(HotwireRegistry::make()))->toBe([]);
});

it('keeps package visual anatomy component-owned', function () {
    $controllerSlots = array_map(
        fn ($controller): array => $controller->styling->visualSlots(),
        HotwireRegistry::make()->controllers(),
    );

    expect($controllerSlots)->each->toBe([]);
});

it('detects ambiguous styling claims in mutated registry fixtures', function () {
    $registries = [
        HotwireRegistry::fromCatalog(registryAuditCatalog([
            'alpha' => registryAuditComponent(Button::class, [
                ['class' => Button::class, 'only' => ['root']],
            ]),
            'beta' => registryAuditComponent(Button::class, [
                ['class' => Button::class, 'only' => ['root']],
            ]),
        ]), __DIR__),
        HotwireRegistry::fromCatalog(registryAuditCatalog([
            'alpha' => registryAuditComponent(Button::class, ['shared-slot' => 'visual']),
            'beta' => registryAuditComponent(Card::class, ['shared-slot' => 'structural']),
        ]), __DIR__),
        HotwireRegistry::fromCatalog(registryAuditCatalog(
            ['alpha' => registryAuditComponent(Button::class, ['shared-slot' => 'visual'])],
            ['beta' => registryAuditController(['shared-slot' => 'visual'])],
        ), __DIR__),
    ];

    expect(registryStylingClaimConflicts($registries[0]))->toBe([
        'Component class ['.Button::class.'] owns multiple registry entries [alpha] and [beta].',
    ])->and(registryStylingClaimConflicts($registries[1]))->toBe([
        'Slot [shared-slot] is classified as both [visual] and [structural].',
    ])->and(registryStylingClaimConflicts($registries[2]))->toBe([
        'Visual slot [shared-slot] is claimed by both [component:alpha] and [controller:beta].',
    ]);
});

it('classifies presentation-free and controller-owned slots as structural', function () {
    $structural = collect(HotwireRegistry::make()->components())
        ->flatMap(fn ($definition): array => $definition->styling->structuralSlots())
        ->unique()
        ->values()
        ->all();

    expect($structural)->toEqualCanonicalizing([
        'alert-dialog',
        'alert-dialog-trigger',
        'aspect-ratio',
        'button-content',
        'carousel-viewport',
        'carousel-container',
        'carousel-nav-wrapper',
        'chart',
        'conditional-field',
        'color-scheme-icon',
        'copy-button',
        'copy-button-icon',
        'copy-button-status',
        'drawer',
        'drawer-overlay',
        'field-label-required',
        'file-upload-announcer',
        'form',
        'image-viewer',
        'image-viewer-source',
        'image-viewer-stage',
        'image-viewer-viewport',
        'image-viewer-image',
        'image-viewer-icon',
        'image-viewer-actions',
        'image-viewer-zoom-control',
        'image-viewer-thumbnail-image',
        'image-viewer-tools',
        'input-otp-slots',
        'input-wrapper',
        'lazy-image',
        'lazy-image-announcement',
        'lazy-image-image',
        'modal',
        'optimistic',
        'overlay-return',
        'pagination-status',
        'read-more-viewport',
        'repeater',
        'repeater-empty',
        'repeater-item',
        'repeater-list',
        'repeater-status',
        'reveal-item',
        'rich-text-input',
        'share-button',
        'share-button-icon',
        'share-button-status',
        'sheet',
        'sheet-overlay',
        'side-panel-panel',
        'toast-trigger',
        'toaster',
    ]);
});

it('keeps Carousel geometry in the structural stylesheet', function () {
    $css = File::get(__DIR__.'/../../resources/css/structural.css');

    expect($css)
        ->toContain('[data-carousel-viewport]')
        ->toContain('[data-carousel-container]')
        ->toContain('[data-carousel-container] > *')
        ->toContain('[data-carousel-axis="x"] [data-carousel-container]')
        ->toContain('[data-carousel-axis="y"] [data-carousel-container]')
        ->toContain('flex: 0 0 var(--carousel-slide-size, 100%)')
        ->toContain('var(--carousel-slide-spacing, 0px)');
});

it('keeps Read More first-paint geometry in the structural stylesheet', function () {
    $css = File::get(__DIR__.'/../../resources/css/structural.css');
    $visual = File::get(__DIR__.'/../../resources/css/presets/nova/read-more.css');

    expect($css)
        ->toContain('[data-slot="read-more-content"]')
        ->toContain('display: flow-root')
        ->toContain('[data-slot="read-more-trigger"][hidden]')
        ->toContain('[data-slot="read-more-fade"][hidden]')
        ->toContain('@media (scripting: enabled)')
        ->toContain('[data-slot="read-more"]:not([data-ready]) > [data-slot="read-more-viewport"][data-state="collapsed"]')
        ->toContain('[data-slot="read-more"][data-ready] > [data-slot="read-more-viewport"][data-state="collapsed"]')
        ->toContain('[data-slot="read-more"]:not([data-transitioning]) > [data-slot="read-more-viewport"][data-state="expanded"]')
        ->toContain('overflow: hidden')
        ->toContain('overflow: visible')
        ->toContain('var(--read-more-collapsed-height, 20rem)')
        ->toContain('transition: max-block-size var(--read-more-motion-duration, 500ms) var(--read-more-motion-easing, ease-in-out)')
        ->toContain(<<<'CSS'
            [data-slot="read-more"][data-transitioning][data-pinning] > [data-slot="read-more-viewport"] {
                max-block-size: var(--read-more-pinned-height);
                overflow: hidden;
                transition: none !important;
            }
            CSS)
        ->toContain(<<<'CSS'
            @media (prefers-reduced-motion: reduce) {
                [data-slot="read-more-viewport"] {
                    transition: none !important;
                }
            }
            CSS)
        ->and($visual)
        ->toContain('--read-more-motion-duration: 500ms')
        ->toContain('--read-more-motion-easing: ease-in-out');
});

it('keeps Side Panel collapse mechanics in the structural stylesheet', function () {
    $css = File::get(__DIR__.'/../../resources/css/structural.css');
    $visual = File::get(__DIR__.'/../../resources/css/presets/nova/side-panel.css');

    expect($css)
        ->toContain('[data-slot="side-panel"]')
        ->toContain('[data-slot="side-panel-panel"]')
        ->toContain('inline-size: var(--side-panel-width, 16rem)')
        ->toContain('[data-slot="side-panel-panel"][data-state="collapsed"]')
        ->toContain('inline-size: var(--side-panel-collapsed-width, 1.75rem)')
        ->toContain('[data-slot="side-panel-panel-content"]')
        ->toContain('overflow: auto')
        ->toContain('inline-size: var(--side-panel-trigger-size, 1.75rem)')
        ->toContain('--side-panel-rail-position: var(--side-panel-width, 16rem)')
        ->toContain('--side-panel-rail-position: var(--side-panel-collapsed-width, 1.75rem)')
        ->toContain('--side-panel-trigger-left: var(--side-panel-rail-position)')
        ->toContain('--side-panel-trigger-right: auto')
        ->toContain('overflow: hidden')
        ->toContain('transition: inline-size var(--side-panel-motion-duration, 200ms) var(--side-panel-motion-easing, ease-in-out)')
        ->toContain('transition: opacity var(--side-panel-content-motion-duration, 150ms) var(--side-panel-motion-easing, ease-in-out)')
        ->and($visual)
        ->toContain('--side-panel-motion-duration: 200ms')
        ->toContain('--side-panel-content-motion-duration: 150ms')
        ->toContain('--side-panel-motion-easing: ease-in-out')
        ->toContain('transition-duration: var(--side-panel-motion-duration)')
        ->toContain('transition-timing-function: var(--side-panel-motion-easing)');
});

it('keeps Sidebar content overflow mechanics in the structural stylesheet', function (string $preset) {
    $structural = File::get(__DIR__.'/../../resources/css/structural.css');
    $visual = app(CssPresetFiles::class)->source($preset)->visualCss();

    expect($structural)
        ->toContain('[data-slot="sidebar-content"]')
        ->toContain('overflow: auto')
        ->toContain('[data-collapsible="icon"] [data-slot="sidebar-content"]')
        ->toContain('overflow-x: hidden')
        ->toContain('overflow-y: auto')
        ->and($visual)
        ->not->toContain('md:overflow-hidden');
})->with('slot catalog presets');

it('keeps corpus-invariant component mechanics in the structural stylesheet', function (string $preset) {
    $structural = File::get(__DIR__.'/../../resources/css/structural.css');
    $visual = app(CssPresetFiles::class)->source($preset)->visualCss();
    $structuralDeclarations = fn (string $selector): string => cssDeclarationsForSelector($structural, $selector);
    $visualUtilities = fn (string $slot): array => cssAppliedUtilitiesForSlot($visual, $slot);
    $forbiddenVisualUtilities = [
        'attachment' => ['relative'],
        'attachment-actions' => ['relative', 'z-20'],
        'attachment-trigger' => ['absolute', 'inset-0', 'z-10'],
        'table-container' => ['w-full', 'overflow-x-auto'],
        'sidebar-gap' => ['w-(--sidebar-width)', 'w-0', 'md:w-(--sidebar-width-icon)', 'hidden'],
        'sidebar-container' => [
            'w-(--sidebar-width)',
            'md:w-(--sidebar-width-icon)',
            'md:w-[calc(var(--sidebar-width-icon)+1rem+2px)]',
            'data-[side=left]:left-0',
            'data-[side=right]:right-0',
            'left-[calc(var(--sidebar-width)*-1)]',
            'right-[calc(var(--sidebar-width)*-1)]',
        ],
    ];

    foreach ($forbiddenVisualUtilities as $slot => $utilities) {
        foreach ($utilities as $utility) {
            expect($visualUtilities($slot))->not->toContain($utility);
        }
    }

    expect($structuralDeclarations('[data-slot="attachment"]'))
        ->toContain('position: relative')
        ->and($structuralDeclarations('[data-slot="attachment-trigger"]'))
        ->toContain('position: absolute')
        ->toContain('inset: 0')
        ->toContain('z-index: 10')
        ->and($structuralDeclarations('[data-slot="attachment-actions"]'))
        ->toContain('position: relative')
        ->toContain('z-index: 20')
        ->and($structuralDeclarations('[data-slot="table-container"]'))
        ->toContain('width: 100%')
        ->toContain('overflow-x: auto')
        ->and($structuralDeclarations(':where([data-slot="sidebar-gap"])'))
        ->toContain('width: var(--sidebar-width)')
        ->and($visualUtilities('table-container'))
        ->toContain('relative')
        ->and($structural)
        ->toContain('@media (width >= 48rem)')
        ->toContain('@media (width < 48rem)')
        ->not->toContain('@media (min-width: 768px)')
        ->not->toContain('@media (max-width: 767px)')
        ->not->toContain('--sidebar-floating-inset,')
        ->not->toContain('--sidebar-floating-edge,')
        ->and($visual)
        ->toContain('@media (width >= 48rem)')
        ->toContain('@media (width < 48rem)')
        ->not->toContain('@media (min-width: 768px)')
        ->not->toContain('@media (max-width: 767px)')
        ->and($structuralDeclarations(':where([data-slot="sidebar-container"])'))
        ->toContain('width: var(--sidebar-width)')
        ->and(cssDeclarationsForSelector($visual, '[data-slot="sidebar"]'))
        ->toContain('--sidebar-floating-inset: 0.5rem')
        ->toContain('--sidebar-floating-edge: 0px')
        ->and($visualUtilities('sidebar-container'))
        ->toContain('p-(--sidebar-floating-inset)')
        ->and(File::get(__DIR__.'/../../docs/components/sidebar.md'))
        ->toContain('`--sidebar-floating-inset`')
        ->toContain('`--sidebar-floating-edge`')
        ->and(cssChainsForSelector($structural, '[data-slot="attachment"]'))
        ->toContain('@layer components')
        ->and(cssChainsForSelector($structural, ':where([data-slot="sidebar-gap"])'))
        ->toContain('@layer components');
})->with('slot catalog presets');

it('collects utilities only when the requested slot is the final slot target', function () {
    $css = <<<'CSS'
        [data-slot="attachment"] [data-slot="attachment-description"] { @apply relative; }
        [data-slot="attachment"][data-state="error"] { @apply border-destructive; }
        CSS;

    expect(cssAppliedUtilitiesForSlot($css, 'attachment'))
        ->toBe(['border-destructive'])
        ->and(cssAppliedUtilitiesForSlot($css, 'attachment-description'))
        ->toBe(['relative']);
});

it('keeps rules that name no slot out of preset modules', function (string $preset) {
    // A preset groups by component; a rule keyed on a technical hook alone belongs to none of them.
    $source = app(CssPresetFiles::class)->source($preset);
    $css = $source->moduleCss();
    $slotless = [];

    foreach ((new CssRules)->parse((new CssRules)->stripComments($css)) as ['chain' => $chain, 'declarations' => $declarations]) {
        $selector = (string) end($chain);

        if (str_contains($selector, 'data-slot') || str_ends_with($selector, '%')) {
            continue;
        }

        $slotless[] = $selector;
    }

    expect($slotless)->toBe([], "Preset [{$preset}] styles something no component owns. Structural rules belong in resources/css/structural.css.")
        ->and(File::get(__DIR__.'/../../resources/css/structural.css'))
        ->toContain(':where([data-hotwire-top-layer][popover])')
        ->and(File::get(app(CssPresetFiles::class)->path($preset)))
        ->toContain('@import "../foundation.css";');
})->with('slot catalog presets');

it('restricts any declared preset base to custom properties in supported theme scopes', function (string $preset) {
    $css = app(CssPresetFiles::class)->source($preset)->baseCss();

    expect(presetBaseViolations($css))->toBe([]);
})->with('slot catalog presets');

it('rejects component selectors and global visual properties from preset base', function () {
    $css = <<<'CSS'
        @theme inline { --radius-action: var(--radius); }
        :root { --radius-action: var(--radius); --font-family: "Fixture; Sans"; --escaped: fixture\;value; }
        [data-slot="button"] { --button-radius: 1rem; }
        [data-theme="dark"] { accent-color: red; }
        CSS;

    expect(presetBaseViolations($css))->toEqualCanonicalizing([
        '[data-slot="button"]',
        '[data-theme="dark"]',
    ]);
});

it('declares every literal slot emitted by any component view', function () {
    // Every view, not only the ones a catalog entry points at. Most package views belong to
    // subcomponents registered in Support\ComponentAliases, which have no catalog entry of their
    // own — their slots are declared under the parent, and nothing else would check them.
    $declared = declaredSlots();

    foreach (File::glob(__DIR__.'/../../resources/views/component-views/*.blade.php') as $path) {
        $slots = literalSlots(File::get($path));

        expect(array_diff($slots, $declared))
            ->toBe([], 'View ['.basename($path).'] emits slots no catalog entry declares.');
    }
});

it('declares slots rendered by components with trivial constructors', function () {
    $declared = declaredSlots();

    foreach (HotwireRegistry::make()->components() as $component) {
        $constructor = (new ReflectionClass($component->class))->getConstructor();

        if (componentRequiresRenderProps($component->key, $constructor)) {
            continue;
        }

        $html = renderAxisComponent($component->key);
        $slots = renderedSlots($html);

        expect(array_diff($slots, $declared))
            ->toBe([], "Component [{$component->key}] rendered undeclared slots.");
    }
});

it('reads axis slots from elements with Stimulus action descriptors', function () {
    $html = '<button data-slot="toggle" data-action="click->toggle#toggle" data-variant="default"></button>';

    expect(renderedAxisSlots($html, 'variant', 'default'))->toBe(['toggle']);
});

it('declares every slot referenced or created by package JavaScript', function () {
    $declared = declaredSlots();
    $referenced = collect(File::allFiles(__DIR__.'/../../resources/js'))
        ->filter(fn (SplFileInfo $file): bool => in_array($file->getExtension(), ['js', 'ts'], true))
        ->flatMap(fn (SplFileInfo $file): array => javascriptSlots($file->getContents()))
        ->unique()
        ->values()
        ->all();

    expect(array_diff($referenced, $declared))->toBe([]);
});

it('gives every visual catalog slot declaration-bearing participation in each preset', function (string $preset) {
    $registry = HotwireRegistry::make();
    $required = collect([
        ...array_values($registry->components()),
        ...array_values($registry->controllers()),
    ])
        ->flatMap(fn ($definition): array => $definition->styling->visualSlots())
        ->unique()
        ->values()
        ->all();
    $css = app(CssPresetFiles::class)->source($preset)->visualCss();
    $styled = visualSlotsWithDeclarations($css);

    expect(array_values(array_diff($required, $styled)))->toBe([]);
})->with('slot catalog presets');

it('declares every slot referenced by each preset', function (string $preset) {
    $css = app(CssPresetFiles::class)->source($preset)->visualCss();

    expect(array_values(array_diff(referencedCssSlots($css), declaredSlots())))->toBe([]);
})->with('slot catalog presets');

it('declares every slot referenced by the structural stylesheet', function () {
    $css = File::get(__DIR__.'/../../resources/css/structural.css');

    expect(array_values(array_diff(referencedCssSlots($css), declaredSlots())))->toBe([]);
});

it('detects empty visual rules and undeclared slot typos in conformance fixtures', function () {
    $css = <<<'CSS'
        [data-slot="button"] {}
        [data-slot="badgge"] { color: red; }
        [data-slot="card"] { @apply has-data-[slot=carrd-footer]:pb-0; }
        CSS;

    expect(array_values(array_diff(['button'], visualSlotsWithDeclarations($css))))->toBe(['button'])
        ->and(array_values(array_diff(referencedCssSlots($css), ['button', 'card'])))
        ->toBe(['badgge', 'carrd-footer']);
});

/** @return string[] */
function registryStylingClaimConflicts(HotwireRegistry $registry): array
{
    $components = $registry->components();
    $componentKeysByClass = [];
    $conflicts = [];

    foreach ($components as $key => $component) {
        if (isset($componentKeysByClass[$component->class])) {
            $existing = $componentKeysByClass[$component->class];
            $conflicts[] = "Component class [{$component->class}] owns multiple registry entries [{$existing}] and [{$key}].";
        }

        $componentKeysByClass[$component->class] ??= $key;
    }

    $claims = [];

    foreach ($components as $key => $component) {
        foreach ($component->styling->slots as $slot => $kind) {
            $family = $component->styling->slotOwner($slot);
            $owner = $family === null ? $key : $componentKeysByClass[$family] ?? $key;
            registryStylingClaim($claims, $conflicts, $slot, $kind, "component:{$owner}");
        }
    }

    foreach ($registry->controllers() as $identifier => $controller) {
        foreach ($controller->styling->slots as $slot => $kind) {
            registryStylingClaim($claims, $conflicts, $slot, $kind, "controller:{$identifier}");
        }
    }

    $conflicts = array_values(array_unique($conflicts));
    sort($conflicts);

    return $conflicts;
}

/**
 * @param  array<string, array{kind: string, owner: string}>  $claims
 * @param  string[]  $conflicts
 */
function registryStylingClaim(array &$claims, array &$conflicts, string $slot, string $kind, string $owner): void
{
    if (isset($claims[$slot]) && $claims[$slot] !== ['kind' => $kind, 'owner' => $owner]) {
        $claimed = $claims[$slot];
        $conflicts[] = $claimed['kind'] !== $kind
            ? "Slot [{$slot}] is classified as both [{$claimed['kind']}] and [{$kind}]."
            : ucfirst($kind)." slot [{$slot}] is claimed by both [{$claimed['owner']}] and [{$owner}].";
    }

    $claims[$slot] ??= ['kind' => $kind, 'owner' => $owner];
}

/**
 * @param  array<string, array<string, mixed>>  $components
 * @param  array<string, array<string, mixed>>  $controllers
 * @return array{components: array<string, array<string, mixed>>, controllers: array<string, array<string, mixed>>}
 */
function registryAuditCatalog(array $components, array $controllers = []): array
{
    return compact('components', 'controllers');
}

/** @param array<mixed> $slots */
function registryAuditComponent(string $class, array $slots): array
{
    return [
        'class' => $class,
        'view' => 'fixture',
        'docs' => 'fixture.md',
        'category' => 'utility',
        'styling' => ['slots' => $slots],
    ];
}

/** @param array<string, 'visual'|'structural'> $slots */
function registryAuditController(array $slots): array
{
    return [
        'source' => 'resources/js/controllers/fixture_controller.js',
        'docs' => 'fixture.md',
        'category' => 'utility',
        'styling' => ['slots' => $slots],
    ];
}

function cssDeclarationsForSelector(string $css, string $expected): string
{
    $rules = new CssRules;
    $declarations = [];

    foreach ($rules->parse($rules->stripComments($css)) as $rule) {
        $selector = trim((string) end($rule['chain']));

        if ($selector === $expected) {
            $declarations[] = $rule['declarations'];
        }
    }

    return implode("\n", $declarations);
}

/** @return string[] */
function cssChainsForSelector(string $css, string $expected): array
{
    $rules = new CssRules;
    $chains = [];

    foreach ($rules->parse($rules->stripComments($css)) as $rule) {
        $selector = trim((string) end($rule['chain']));

        if ($selector === $expected) {
            $chains = [...$chains, ...$rule['chain']];
        }
    }

    return array_values(array_unique($chains));
}

/** @return array<string, string[]> */
function cssAppliedUtilitiesBySelector(string $css): array
{
    $rules = new CssRules;
    $utilities = [];

    foreach ($rules->parse($rules->stripComments($css)) as $rule) {
        $selector = trim((string) end($rule['chain']));
        preg_match_all('/@apply\s+([^;}]+)/s', $rule['declarations'], $matches);

        foreach ($matches[1] as $application) {
            $utilities[$selector] = [
                ...($utilities[$selector] ?? []),
                ...(preg_split('/\s+/', trim($application)) ?: []),
            ];
        }
    }

    return $utilities;
}

/** @return string[] */
function cssAppliedUtilitiesForSlot(string $css, string $slot): array
{
    $rules = new CssRules;

    return collect(cssAppliedUtilitiesBySelector($css))
        ->filter(function (array $utilities, string $selector) use ($rules, $slot): bool {
            foreach ($rules->splitTopLevel($selector, ',') as $branch) {
                preg_match_all('/\[data-slot\s*=\s*["\']?([a-z][a-z0-9-]*)["\']?\s*\]/', $branch, $matches);

                if (($matches[1][array_key_last($matches[1])] ?? null) === $slot) {
                    return true;
                }
            }

            return false;
        })
        ->flatten()
        ->values()
        ->all();
}

/** @return string[] */
function declaredSlots(): array
{
    $registry = HotwireRegistry::make();

    return collect([...array_values($registry->components()), ...array_values($registry->controllers())])
        ->flatMap(fn ($definition): array => array_keys($definition->styling->slots))
        ->unique()
        ->values()
        ->all();
}

/** @return string[] */
function literalSlots(string $contents): array
{
    preg_match_all(
        '/["\']data-slot["\']\s*=>\s*["\']([a-z][a-z0-9-]*)["\']|data-slot\s*=\s*["\']([a-z][a-z0-9-]*)["\']/',
        $contents,
        $matches,
    );

    return array_values(array_unique(array_filter([...$matches[1], ...$matches[2]])));
}

/** @return string[] */
function javascriptSlots(string $contents): array
{
    preg_match_all(
        '/\.dataset\.slot\s*=\s*["\']([a-z][a-z0-9-]*)["\']|data-slot\s*=\s*["\']?([a-z][a-z0-9-]*)["\']?|setAttribute\(\s*["\']data-slot["\']\s*,\s*["\']([a-z][a-z0-9-]*)["\']/',
        $contents,
        $matches,
    );

    return array_values(array_unique(array_filter([...$matches[1], ...$matches[2], ...$matches[3]])));
}

/** Return the real `## Styling hooks` section while ignoring headings in fenced examples. */
function stylingHooksSection(string $contents): ?string
{
    $lines = preg_split('/(?<=\n)/', $contents) ?: [];
    $offset = 0;
    $start = null;
    $fence = null;

    foreach ($lines as $line) {
        $text = rtrim($line, "\r\n");

        if ($fence !== null) {
            if (preg_match('/^\s{0,3}(`{3,}|~{3,})\s*$/', $text, $closing) === 1
                && $closing[1][0] === $fence[0]
                && strlen($closing[1]) >= strlen($fence)) {
                $fence = null;
            }
        } elseif (preg_match('/^\s{0,3}(`{3,}|~{3,})/', $text, $opening) === 1) {
            $fence = $opening[1];
        } elseif ($start === null && preg_match('/^\s{0,3}## Styling hooks\s*$/', $text) === 1) {
            $start = $offset + strlen($line);
        } elseif ($start !== null && preg_match('/^\s{0,3}#{1,2}(?:\s+|$)/', $text) === 1) {
            return substr($contents, $start, $offset - $start);
        }

        $offset += strlen($line);
    }

    return $start === null ? null : substr($contents, $start);
}

/** @return string[] */
function visualSlotsWithDeclarations(string $css): array
{
    return app(CssSlots::class)->withDeclarations($css);
}

/**
 * Collect every slot a stylesheet names, in selectors and in Tailwind `data-[slot=…]` variants alike.
 *
 * The variant form appears only inside `@apply`, so a typo there is invisible to a selector-only scan.
 *
 * @return string[]
 */
function referencedCssSlots(string $css): array
{
    return app(CssSlots::class)->referenced($css);
}

/** @return string[] */
function presetBaseViolations(string $css): array
{
    return app(CssCustomProperties::class)->inspectPresetBase($css)['violations'];
}
