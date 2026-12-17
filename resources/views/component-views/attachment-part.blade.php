@aware(['state' => 'done'])

<{{ $tag }} data-slot="{{ $slotName }}" @isset($variant) data-variant="{{ $variant }}" @endisset data-state="{{ $state }}" {{ $attributes->except('data-state') }}>{{ $slot }}</{{ $tag }}>
