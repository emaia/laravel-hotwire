@php
    use Emaia\LaravelHotwire\Support\StimulusAttributes;

    $hasText = ! $slot->isEmpty();
    $action ??= 'copy';
    $icon ??= 'copy';
    $rootAttributes = StimulusAttributes::merge([
        'data-slot' => $slotNames['root'],
        'data-controller' => 'copy-to-clipboard',
        'data-copy-to-clipboard-text-value' => $value === null ? null : e($value),
        'data-copy-to-clipboard-from-value' => $from === null ? null : e($from),
        'data-copy-to-clipboard-success-message-value' => e($labels['copied']),
        'data-copy-to-clipboard-success-duration-value' => $duration,
        'data-copy-to-clipboard-share-title-value' => ($shareTitle ?? null) === null ? null : e($shareTitle),
        'data-copy-to-clipboard-share-text-value' => ($shareText ?? null) === null ? null : e($shareText),
    ], $attributes, $stimulus, protectedPrefixes: ['data-copy-to-clipboard-', 'data-slot']);
@endphp

<span {{ $rootAttributes }}>
    <x-hw::button
        :variant="$variant"
        :size="$size ?? ($hasText ? 'default' : 'icon')"
        :aria-label="$hasText ? null : $label"
        data-controller="tooltip"
        data-copy-to-clipboard-target="button"
        :data-action="'copy-to-clipboard#'.$action.' copy-to-clipboard:copied->tooltip#'.($hasText ? 'show' : 'confirm')"
        :data-tooltip-side-value="$tooltipSide"
        :data-tooltip-align-value="$tooltipAlign"
        :data-tooltip-manual-value="$hasText ? 'true' : null"
        :data-tooltip-auto-close-after-value="$hasText ? $duration : null"
        :data-tooltip-confirm-duration-value="$hasText ? null : $duration"
    >
        <span data-slot="{{ $slotNames['icon'] }}" aria-hidden="true" data-copy-to-clipboard-target="feedback"><x-hw::icon :name="$icon" /></span>
        <template data-copy-to-clipboard-target="success"><x-hw::icon name="check" /></template>
        {{ $slot }}
        @if ($hasText)
            <x-hw::tooltip>{{ $labels['copied'] }}</x-hw::tooltip>
        @else
            <x-hw::tooltip>{{ $label }}</x-hw::tooltip>
            <x-hw::tooltip confirmation>{{ $labels['copied'] }}</x-hw::tooltip>
        @endif
    </x-hw::button>
    <span data-slot="{{ $slotNames['status'] }}" role="status" data-copy-to-clipboard-target="status"></span>
</span>
