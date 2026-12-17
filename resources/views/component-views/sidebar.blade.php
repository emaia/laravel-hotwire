@aware(['sidebarState' => 'expanded', 'sidebarIdentifier' => 'sidebar'])

@php
    use Emaia\LaravelHotwire\Support\RevealItems;
    use Emaia\LaravelHotwire\Support\StimulusAttributes;
    use Emaia\LaravelHotwire\Support\StimulusIdentifier;

    $sidebarIdentifier = StimulusIdentifier::guard((string) $sidebarIdentifier, 'sidebar');
    $collapsed = $sidebarState === 'collapsed';
    $slotHtml = $slot->toHtml();
    if ($reveal) {
        $resolvedItems = RevealItems::resolve($slotHtml);
        $slotHtml = $resolvedItems['html'];
        foreach ($resolvedItems['warnings'] as $warning) {
            logger()->warning($warning);
        }
    }
    $userStyle = trim((string) $attributes->get('style'));
    $revealStyle = $reveal ? collect([
        $revealStagger !== null ? "--reveal-stagger: {$revealStagger}" : null,
        $revealDuration !== null ? "--reveal-duration: {$revealDuration}" : null,
        $revealDelay !== null ? "--reveal-delay: {$revealDelay}" : null,
        $revealMaxSteps !== null ? "--reveal-max-steps: {$revealMaxSteps}" : null,
    ])->filter()->implode('; ') : '';
    $style = collect([$revealStyle, $userStyle !== '' ? $userStyle : null])->filter()->implode('; ');
    $style = $style !== '' ? $style.';' : null;
    $surfaceAttributes = fn (array $internal) => StimulusAttributes::merge(array_merge($internal, [
        'data-controller' => $reveal ? 'reveal' : null,
        'data-reveal-trigger-value' => $reveal ? 'load' : null,
        'data-reveal-scope' => $reveal ? 'document' : null,
        'data-motion' => $reveal ? $revealMotion : ($internal['data-motion'] ?? null),
        'style' => $style,
    ]), $attributes, except: ['style'], protectedPrefixes: array_values(array_filter([
        'data-slot',
        'data-side',
        "data-{$sidebarIdentifier}-target",
        // Only while the internal Reveal is the one driving them; with the prop off the visitor is
        // free to mount their own reveal and configure it.
        $reveal ? 'data-reveal-' : null,
        $reveal ? 'data-motion' : null,
    ])));
@endphp

@if ($collapsible === 'none')
    <aside
        {{ $surfaceAttributes([
            'data-slot' => $slotName,
            'data-sidebar' => 'sidebar',
            'data-side' => $side,
            'data-variant' => $variant,
            'data-collapsible' => 'none',
        ]) }}
    >{!! $slotHtml !!}</aside>
@else
    <div
        data-slot="{{ $slotName }}"
        data-{{ $sidebarIdentifier }}-target="modal"
        data-state="{{ $sidebarState }}"
        data-mobile-state="closed"
        data-motion="{{ $motion }}"
        data-side="{{ $side }}"
        data-variant="{{ $variant }}"
        data-collapsible="{{ $collapsed ? $collapsible : '' }}"
        data-sidebar-collapsible="{{ $collapsible }}"
    >
        <div
            data-slot="{{ $backdropSlotName }}"
            data-mobile-state="closed"
            data-{{ $sidebarIdentifier }}-target="backdrop"
            data-action="click->{{ $sidebarIdentifier }}#clickOutside"
        ></div>
        <div data-slot="{{ $gapSlotName }}"></div>
        <div
            {{ $surfaceAttributes([
                'data-slot' => $containerSlotName,
                'data-mobile-state' => 'closed',
                'data-side' => $side,
                "data-{$sidebarIdentifier}-target" => 'dialog',
            ]) }}
        >
            <aside data-slot="{{ $innerSlotName }}" data-sidebar="sidebar">
                {!! $slotHtml !!}
            </aside>
        </div>
    </div>
@endif
