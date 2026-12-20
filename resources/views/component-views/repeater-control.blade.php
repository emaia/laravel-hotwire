@php
    $hasText = ! $slot->isEmpty();
    $buttonAttributes = \Emaia\LaravelHotwire\Support\StimulusAttributes::merge([
        'data-repeater-target' => $target,
        'data-action' => $action,
    ], $attributes, except: ['direction'], protectedPrefixes: ['data-repeater-target']);
@endphp

<x-hw::button
    :variant="$variant"
    :size="$size ?? ($hasText ? 'sm' : 'icon-sm')"
    :aria-label="$hasText ? null : $label"
    :attributes="$buttonAttributes"
>{{ $hasText ? $slot : '' }}@unless ($hasText)<x-hw::icon :name="$icon" aria-hidden="true" />@endunless</x-hw::button>
