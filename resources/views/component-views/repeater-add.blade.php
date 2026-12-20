<x-hw::button
    :variant="$variant"
    :size="$size"
    :attributes="$attributes->except(['data-repeater-target', 'data-action'])"
    data-repeater-target="add"
    data-action="repeater#add"
>{{ $slot->isEmpty() ? $defaultText : $slot }}</x-hw::button>
