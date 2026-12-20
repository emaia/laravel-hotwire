@php
    $buttonAttributes = \Emaia\LaravelHotwire\Support\StimulusAttributes::merge([
        'data-repeater-target' => 'add',
        'data-action' => 'repeater#add',
    ], $attributes, protectedPrefixes: ['data-repeater-target']);
@endphp

<x-hw::button
    :variant="$variant"
    :size="$size"
    :attributes="$buttonAttributes"
>{{ $slot->isEmpty() ? $defaultText : $slot }}</x-hw::button>
