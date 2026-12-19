<div
    {{ $attributes->except('data-overlay-return-region')->merge([
        'data-slot' => $slotName,
        'data-overlay-return-region' => $name,
        'data-overlay-return-error' => __('hotwire::ui.overlay_return.failed'),
    ]) }}
>{{ $slot }}</div>
