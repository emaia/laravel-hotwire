<x-hw::icon
    name="loader-circle"
    data-slot="{{ $slotName }}"
    {{ $attributes->merge(['role' => 'status', 'aria-label' => __('hotwire::ui.spinner')]) }}
/>
