@php
    $failureAttributes = \Emaia\LaravelHotwire\Support\StimulusAttributes::merge([
        'data-controller' => 'submit-failure',
        'hidden' => true,
    ], $attributes, $stimulus);
@endphp

<x-hw::alert :variant="$variant" :attributes="$failureAttributes">
    <x-hw::alert.icon><x-hw::icon name="alert-circle" aria-hidden="true" /></x-hw::alert.icon>
    @if ($title !== '')
        <x-hw::alert.title>{{ $title }}</x-hw::alert.title>
    @endif
    <x-hw::alert.description>{{ $slot->isEmpty() ? $defaultDescription : $slot }}</x-hw::alert.description>
</x-hw::alert>
