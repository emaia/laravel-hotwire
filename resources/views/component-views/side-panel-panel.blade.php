@aware(['sidePanelIdentifier' => 'side-panel', 'sidePanelPanelId' => null, 'sidePanelState' => 'expanded'])

@php
    extract($compute($sidePanelPanelId, $sidePanelIdentifier, $sidePanelState, $attributes));
@endphp

<aside {{ $panelAttributes }}>
    <div data-slot="{{ $panelContentSlotName }}" data-state="{{ $sidePanelState }}">{{ $slot }}</div>
</aside>
