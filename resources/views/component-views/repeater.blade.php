@php
    extract($compute($attributes));
@endphp

<div {{ $repeaterAttributes }}>
    @if ($name !== null && $name !== '')
        {{-- Sent before the items so a list with every item removed still reaches the server, as an empty value. --}}
        <input type="hidden" name="{{ $name }}" value="">
    @endif
    {{ $slot }}
    <span data-slot="{{ $statusSlotName }}" role="status" data-repeater-target="status"></span>
</div>
