@php
    use Emaia\LaravelHotwire\Support\FrameTarget;
    use Emaia\LaravelHotwire\Support\OverlayPresentation;
    use Emaia\LaravelHotwire\Support\StimulusAttributes;

    $buttonCommand = $resolveCommand($attributes);
    $isButton = $as === 'button';
    $isAnchor = $as === 'a';
    $disabled = $attributes->has('disabled') && ! in_array($attributes->get('disabled'), [false, null], true);
    $targetFrame = FrameTarget::resolve($frame, $attributes);
    $resolvedFrame = $disabled ? null : $targetFrame;
    $presentation = OverlayPresentation::resolve(
        OverlayPresentation::inferFamily($overlay, $targetFrame, $overlaySide, $overlaySize),
        $overlaySide,
        $overlaySize,
    );
    $opensOverlay = $presentation['family'] !== null || $overlayReturn !== null;
    if ($busyLayout !== null && $attributes->has('data-turbo-submits-with')) {
        throw new InvalidArgumentException('Button [busy] cannot combine with data-turbo-submits-with, which replaces the button content while it submits.');
    }
    if ($opensOverlay && (! $isAnchor || (! $disabled && ($resolvedFrame === null || ! $attributes->get('href'))))) {
        throw new InvalidArgumentException('Overlay options require a framed anchor button.');
    }

    $buttonAttributes = StimulusAttributes::merge([
        'type' => $isButton ? $type : null,
        'href' => $isAnchor && ! $disabled ? $attributes->get('href') : null,
        'disabled' => $isButton && $disabled ? true : null,
        'aria-disabled' => $isAnchor && $disabled ? 'true' : $attributes->get('aria-disabled'),
        'tabindex' => $isAnchor && $disabled ? '-1' : $attributes->get('tabindex'),
        'data-slot' => $slotName,
        'data-variant' => $variant,
        'data-size' => $size,
        'data-turbo-frame' => $resolvedFrame,
        'data-overlay-family' => $isAnchor && ! $disabled ? $presentation['family'] : null,
        'data-overlay-side' => $isAnchor && ! $disabled ? $presentation['side'] : null,
        'data-overlay-size' => $isAnchor && ! $disabled ? $presentation['size'] : null,
        'data-overlay-return-to' => $isAnchor && ! $disabled ? $overlayReturn : null,
        'data-controller' => $buttonController,
        'data-action' => $buttonAction,
        'data-tooltip-side-value' => $hasTooltip ? $tooltipSide : null,
        'data-tooltip-align-value' => $hasTooltip ? $tooltipAlign : null,
        'data-tooltip-motion-value' => $hasTooltip ? $tooltipMotion : null,
        'data-tooltip-enabled-when-value' => $hasTooltip ? $tooltipEnabledWhen : null,
        'data-tooltip-manual-value' => $hasTooltip && $tooltipManual ? 'true' : null,
        'data-tooltip-auto-close-after-value' => $hasTooltip ? $tooltipAutoCloseAfter : null,
        'data-busy-layout' => $busyLayout,
        'data-busy-delay' => $busyDelayValue,
        'commandfor' => $buttonCommand['for'] ?? $attributes->get('commandfor'),
        'command' => $buttonCommand['command'] ?? null,
        'aria-controls' => $buttonCommand['for'] ?? $attributes->get('aria-controls'),
        'aria-expanded' => ($buttonCommand['expanded'] ?? false) ? 'false' : $attributes->get('aria-expanded'),
        'data-command-exclusive' => $commandExclusive ? true : null,
    ], $attributes, $stimulus, except: ['command', 'command-for', 'command-exclusive', 'commandfor', 'aria-controls', 'aria-expanded', 'data-command-exclusive', 'busy', 'busy-delay', 'type', 'href', 'disabled', 'aria-disabled', 'tabindex', 'frame', 'data-turbo-frame', 'hotkey', 'tooltip', 'tooltip-side', 'tooltip-align', 'tooltip-motion', 'tooltip-enabled-when', 'tooltip-manual', 'tooltip-auto-close-after', 'data-tooltip-content-value', 'overlay', 'overlay-side', 'overlay-size', 'overlay-return', 'data-overlay-return-to'], protectedPrefixes: $buttonProtectedPrefixes);
@endphp

<{{ $as }} {{ $buttonAttributes }}>
    @if ($busyLayout !== null)
        <span data-slot="{{ $contentSlotName }}">{{ $slot }}</span>
        <x-hw::spinner data-button-spinner role="presentation" aria-hidden="true" aria-label="" />
    @else
        {{ $slot }}
    @endif
    @if ($hasTooltip)
        <x-hw::tooltip>{{ $tooltip }}</x-hw::tooltip>
    @endif
</{{ $as }}>
