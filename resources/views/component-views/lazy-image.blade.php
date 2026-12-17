@php
    use Emaia\LaravelHotwire\Support\StimulusAttributes;

    $style = $attributes->get('style', '');
    if ($width !== null) {
        $style = "--lazy-image-ratio: {$width} / {$height}; {$style}";
    }

    $rootAttributes = StimulusAttributes::merge([
        'data-slot' => $slotNames['root'],
        'data-controller' => 'lazy-image',
        'data-lazy-image-url-value' => e($src),
        'data-lazy-image-interval-value' => $interval,
        'data-lazy-image-max-attempts-value' => $maxAttempts,
        'data-lazy-image-timeout-value' => $timeout,
        'data-state' => $ready ? 'ready' : 'loading',
        'data-fit' => $fit,
        'style' => $style ?: null,
    ], $attributes, $stimulus, except: ['style'], protectedPrefixes: ['data-lazy-image-', 'data-slot', 'data-state', 'data-fit'])
        ->except(['data-lazy-image-active', 'data-sized']);
@endphp

@php($state = $ready ? 'ready' : 'loading')

<div {{ $rootAttributes }} @if ($width !== null) data-sized @endif>
    <img
        {{ $imageAttributes }}
        data-slot="{{ $slotNames['image'] }}"
        data-state="{{ $state }}"
        data-lazy-image-target="image"
        alt="{{ $alt }}"
        @if ($ready) src="{{ $src }}" @endif
        @if ($width !== null) width="{{ $width }}" height="{{ $height }}" @endif
    >
    <div data-slot="{{ $slotNames['loading'] }}" data-state="{{ $state }}">
        @isset($loading)
            {{ $loading }}
        @else
            <x-hw::spinner aria-hidden="true" />
            <span>{{ $labels['loading'] }}</span>
        @endisset
    </div>
    <div data-slot="{{ $slotNames['unavailable'] }}" data-state="{{ $state }}">
        @isset($unavailable)
            {{ $unavailable }}
        @else
            {{ $labels['unavailable'] }}
        @endisset
    </div>
    <span
        data-slot="{{ $slotNames['announcement'] }}"
        data-lazy-image-target="announcement"
        data-message="{{ $labels['unavailable'] }}"
        role="status"
        aria-atomic="true"
    ></span>
</div>
