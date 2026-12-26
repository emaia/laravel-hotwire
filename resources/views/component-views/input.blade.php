@aware(['fieldName' => null, 'fieldId' => null, 'fieldScope' => null, 'fieldErrorKey' => null, 'fieldRequired' => false, 'fieldControlContext' => null])

@php
    $explicitName = $name ?? null;
    $explicitId = $id ?? null;
    $id = \Emaia\LaravelHotwire\Support\FieldKey::resolveId($explicitId, $explicitName, $fieldId, $fieldName);
    if ($explicitId === null && $explicitName !== null && $explicitName !== '' && $explicitName !== $fieldName) {
        $id = \Emaia\LaravelHotwire\Support\FieldKey::scopedToId($fieldScope, $explicitName);
    }
    $errorKey = \Emaia\LaravelHotwire\Support\FieldKey::resolveErrorKey($errorKey ?? null, $explicitName, $fieldErrorKey, $fieldName);
    $name = $explicitName ?? $fieldName;
    extract($compute($name, $id, $fieldId, $errorKey, $fieldRequired ?? false, $errors ?? new \Illuminate\Support\ViewErrorBag, $attributes));

    $errorReference = null;
    if ($fieldControlContext instanceof \Emaia\LaravelHotwire\Support\FieldContext && $resolvedId) {
        $fieldControlContext->registerControl(
            $resolvedId,
            $name,
            in_array($type, ['radio', 'checkbox'], true) ? $type : 'control',
            $errorId,
            $resolvedErrorKey,
            $isRequired,
        );
        $errorReference = $fieldControlContext->errorReference($errorId, $name, $resolvedErrorKey);
    }

    $inputAttributes = \Emaia\LaravelHotwire\Support\StimulusAttributes::merge([
        'data-slot' => $slotName,
        'data-checkable' => $isCheckable ? 'true' : 'false',
        'type' => $type,
        'id' => $resolvedId,
        'name' => $name ?: null,
        'value' => $resolvedValue,
        'readonly' => $copyable ? true : null,
        'checked' => $isCheckable && $isChecked ? true : null,
        'aria-describedby' => $errorReference,
        'aria-invalid' => $hasErrors ? 'true' : null,
        'data-invalid' => $hasErrors ? true : null,
        'aria-required' => $isRequired ? 'true' : null,
        'required' => $isRequired ? true : null,
        'data-controller' => $elementController ?: null,
        'data-action' => $elementAction,
        'data-auto-submit-delay-param' => $autoSubmitDelayParam,
        'data-input-mask-mask-value' => $mask !== null ? e($resolvedMask) : null,
        'data-clear-input-target' => $clearable ? 'input' : null,
        'class' => $class ?: null,
    ], $attributes, $stimulus, except: ['required', 'checked', 'auto-submit', 'auto-submit-delay'], protectedPrefixes: $internalPrefixes);
@endphp

@if ($hasWrapper)
<span
    data-slot="{{ $wrapperSlotName }}"
    data-clearable="{{ $clearable ? 'true' : 'false' }}"
    @if ($copyable) data-copyable @endif
    @if ($copyDirection) dir="{{ $copyDirection }}" @endif
    @if ($wrapperClass !== '') class="{{ $wrapperClass }}" @endif
    @if ($clearable) data-controller="clear-input" @endif
>
@endif

<input
    {{ $inputAttributes }}
/>

@if ($hasWrapper)
    @if ($copyable)
    <x-hw::copy-button from=":scope > input" size="icon-xs" :label="$copyLabel" :labels="$copyLabels" />
    @elseif ($clearable)
    <button
        type="button"
        data-state="hidden"
        data-slot="{{ $clearButtonSlotName }}"
        data-clear-input-target="clearButton"
        @unless ($clearTabbable) tabindex="-1" @endunless
        aria-label="{{ __('hotwire::ui.input.clear') }}"
    >
        <x-hw::icon name="circle-x" />
    </button>
    @endif
</span>
@endif
