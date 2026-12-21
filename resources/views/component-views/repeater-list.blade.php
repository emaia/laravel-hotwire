<div {{ $attributes->except(['data-slot', 'data-repeater-target'])->merge(['role' => 'list', 'data-slot' => $slotName, 'data-repeater-target' => 'list']) }}>{{ $slot }}</div>
