<x-hw::icon
    name="loader-circle"
    data-slot="{{ $slotName }}"
    {{ $attributes->except('data-busy-when')->merge(['role' => 'status', 'aria-label' => __('hotwire::ui.spinner'), 'data-busy-when' => $busyWhen]) }}
/>
