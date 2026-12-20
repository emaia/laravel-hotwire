@php
    $hasText = ! $slot->isEmpty();
@endphp

<x-hw::button
    :variant="$variant"
    :size="$size ?? ($hasText ? 'sm' : 'icon-sm')"
    :aria-label="$hasText ? null : $label"
    :attributes="$attributes->except(['data-repeater-target', 'data-action', 'direction'])"
    :data-repeater-target="$target"
    :data-action="$action"
>{{ $hasText ? $slot : '' }}@unless ($hasText)<x-hw::icon :name="$icon" aria-hidden="true" />@endunless</x-hw::button>
