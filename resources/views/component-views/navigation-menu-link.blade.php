@aware(['navigationMenuId' => null])

@php
    if ($value !== null && ($navigationMenuId === null || $value === '')) {
        throw new InvalidArgumentException('Navigation Menu submenu links require a non-empty value and a Navigation Menu root.');
    }

    $linkAttributes = \Emaia\LaravelHotwire\Support\StimulusAttributes::merge([
        'href' => $href,
        'aria-current' => $current ? 'page' : null,
        'data-turbo-frame' => \Emaia\LaravelHotwire\Support\FrameTarget::resolve($frame, $attributes),
        'data-slot' => $slotName,
        'data-navigation-menu-target' => 'link',
        'data-navigation-menu-trigger-id' => $value === null ? null : "{$navigationMenuId}-trigger-".rawurlencode($value),
        'data-action' => 'pointerenter->navigation-menu#hoverLink pointerleave->navigation-menu#cancelOpen',
    ], $attributes, except: ['data-turbo-frame', 'data-slot'], protectedPrefixes: ['data-navigation-menu-']);
@endphp

<a {{ $linkAttributes }}>{{ $slot }}</a>
