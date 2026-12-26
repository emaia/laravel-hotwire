<?php

use Emaia\LaravelHotwire\Registry\HotwireRegistry;
use Emaia\LaravelHotwire\Support\ComponentAliases;
use Illuminate\Support\Str;

it('documents constructor props on the component or family page', function () {
    $registry = HotwireRegistry::make();
    $components = $registry->components();
    $classes = array_map(fn ($component) => $component->class, $components) + ComponentAliases::subComponents();
    $stimulusGuide = file_get_contents($registry->basePath().'/docs/stimulus-helpers.md');
    $pages = [];
    $missing = [];

    foreach ($classes as $key => $class) {
        $component = $components[$key] ?? $components[Str::before($key, '.')];
        $doc = $component->docs;
        $page = $pages[$doc] ??= file_get_contents($registry->basePath().'/'.$doc);
        $constructor = (new ReflectionClass($class))->getConstructor();

        foreach ($constructor?->getParameters() ?? [] as $parameter) {
            $name = $parameter->getName();

            // Composed buttons and separators use the owning family's slot internally.
            if ($name === 'slotName' && in_array($key, ['button', 'separator'], true)) {
                continue;
            }

            if ($name === 'stimulus') {
                if (! str_contains($stimulusGuide, "`{$key}`")) {
                    $missing[] = "docs/stimulus-helpers.md: <hw:{$key}> stimulus";
                }

                continue;
            }

            $prop = Str::kebab($name);
            if (! Str::contains($page, ["`{$prop}`", "`{$name}`"])) {
                $missing[] = "{$doc}: <hw:{$key}> {$prop}";
            }
        }
    }

    expect($missing)->toBe([]);
});
