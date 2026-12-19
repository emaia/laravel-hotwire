@aware(['fieldName' => null, 'fieldId' => null, 'fieldErrorKey' => null])

@php
    $explicitName = $checkboxGroupName ?? null;
    $resolvedName = $explicitName ?? $fieldName;
    $resolvedId = \Emaia\LaravelHotwire\Support\FieldKey::resolveId($checkboxGroupId ?? null, $explicitName, $fieldId, $fieldName);
    $resolvedErrorKey = \Emaia\LaravelHotwire\Support\FieldKey::resolveErrorKey($checkboxGroupErrorKey ?? null, $explicitName, $fieldErrorKey, $fieldName);
    extract($compute($resolvedName, $resolvedId, $resolvedErrorKey, $errors, $attributes));

    $labelId = $fieldOwnerContext->labelId();
    $fieldOwnsSet = $checkboxGroupFieldContext instanceof \Emaia\LaravelHotwire\Support\FieldContext
        && $checkboxGroupFieldContext->ownsSet();
    $hasExplicitAccessibleName = $attributes->has('aria-labelledby') || $attributes->has('aria-label');
    $errorReference = null;

    if ($checkboxGroupFieldContext instanceof \Emaia\LaravelHotwire\Support\FieldContext) {
        $labelId = $checkboxGroupFieldContext->registerSelection(
            $labelId,
            $hasExplicitAccessibleName,
            $resolvedName,
            $baseId,
            $resolvedErrorKey,
        );
        $errorReference = $checkboxGroupFieldContext->errorReference($errorId, $resolvedName, $resolvedErrorKey);
    }

    $checkboxGroupAttributes = \Emaia\LaravelHotwire\Support\StimulusAttributes::merge([
        'data-slot' => $slotName,
        'role' => $fieldOwnsSet ? null : 'group',
        'aria-labelledby' => $fieldOwnsSet || $hasExplicitAccessibleName ? null : $labelId,
        'data-orientation' => $checkboxGroupOrientation,
        'data-controller' => $wrapperController ?: null,
        'data-checkbox-select-all-disable-indeterminate-value' => $checkboxGroupSelectAll && $checkboxGroupDisableIndeterminate ? 'true' : null,
        'class' => filled($checkboxGroupWrapperClass) ? $checkboxGroupWrapperClass : null,
    ], $attributes, $checkboxGroupStimulus, except: ['select-all', 'disable-indeterminate', 'auto-submit', 'auto-submit-delay', 'orientation', 'disabled'], protectedPrefixes: $internalPrefixes);
@endphp

<div
    {{ $checkboxGroupAttributes }}
>
    @if ($checkboxGroupSelectAll)
        @php
            $selectAllId = $baseId ? $baseId.'-all' : null;
        @endphp
        <label data-slot="{{ $itemSlotName }}" @if (filled($checkboxGroupLabelClass)) class="{{ $checkboxGroupLabelClass }}" @endif>
            <input
                data-slot="{{ $inputSlotName }}"
                data-checkable="true"
                type="checkbox"
                @if (filled($checkboxGroupClass)) class="{{ $checkboxGroupClass }}" @endif
                data-checkbox-select-all-target="checkboxAll"
                @if ($selectAllId) id="{{ $selectAllId }}" @endif
                @if ($errorReference) aria-describedby="{{ $errorReference }}" @endif
                @if ($hasErrors) aria-invalid="true" data-invalid @endif
                @if ($checkboxGroupDisabled) disabled @endif
                @if ($elementAction) data-action="{!! $elementAction !!}" @endif
                @if ($autoSubmitDelayParam !== null) data-auto-submit-delay-param="{{ $autoSubmitDelayParam }}" @endif
            />
            <span data-slot="{{ $itemContentSlotName }}">{{ $checkboxGroupSelectAllLabel ?: __('hotwire::ui.checkbox_group.select_all') }}</span>
        </label>
    @endif

    @foreach ($checkboxGroupOptions as $value => $label)
        @php
            $resolvedId = $baseId ? $baseId.'-'.\Illuminate\Support\Str::slug((string) $value) : null;
        @endphp
        <label data-slot="{{ $itemSlotName }}" @if (filled($checkboxGroupLabelClass)) class="{{ $checkboxGroupLabelClass }}" @endif>
            <input
                data-slot="{{ $inputSlotName }}"
                data-checkable="true"
                type="checkbox"
                @if (filled($checkboxGroupClass)) class="{{ $checkboxGroupClass }}" @endif
                @if ($name) name="{{ $name }}" @endif
                value="{{ $value }}"
                @if ($resolvedId) id="{{ $resolvedId }}" @endif
                @if ($errorReference) aria-describedby="{{ $errorReference }}" @endif
                @if ($hasErrors) aria-invalid="true" data-invalid @endif
                @if ($checkboxGroupDisabled) disabled @endif
                @if ($checkboxGroupSelectAll) data-checkbox-select-all-target="checkbox" @endif
                @if ($elementAction) data-action="{!! $elementAction !!}" @endif
                @if ($autoSubmitDelayParam !== null) data-auto-submit-delay-param="{{ $autoSubmitDelayParam }}" @endif
                @if (in_array($value, $resolvedSelected)) checked @endif
            />
            <span data-slot="{{ $itemContentSlotName }}">{{ $label }}</span>
        </label>
    @endforeach

    {{ $slot }}
</div>
