<div {{ $attributes->except(['data-slot', 'data-repeater-target'])->merge(['data-slot' => $slotName, 'data-repeater-target' => 'empty']) }}>{{ $slot }}</div>
