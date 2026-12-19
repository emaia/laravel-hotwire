@aware(['fieldName' => null, 'fieldId' => null, 'fieldScope' => null, 'fieldErrorKey' => null, 'fieldRequired' => false])

@php
    $explicitName = $name ?? null;
    $explicitId = $id ?? null;
    $id = \Emaia\LaravelHotwire\Support\FieldKey::resolveId($explicitId, $explicitName, $fieldId, $fieldName);
    if ($explicitId === null && $explicitName !== null && $explicitName !== '' && $explicitName !== $fieldName) {
        $id = \Emaia\LaravelHotwire\Support\FieldKey::scopedToId($fieldScope, $explicitName);
    }
    $errorKey = \Emaia\LaravelHotwire\Support\FieldKey::resolveErrorKey($errorKey ?? null, $explicitName, $fieldErrorKey, $fieldName);
    $name = $explicitName ?? $fieldName;
    extract($compute($name, $id, $errorKey, $fieldRequired ?? false, $errors, $attributes));

    $errorReference = null;
    if ($multiSelectFieldContext instanceof \Emaia\LaravelHotwire\Support\FieldContext && $resolvedId) {
        $multiSelectFieldContext->registerControl($resolvedId, $submissionName, errorId: $errorId, errorKey: $resolvedErrorKey, required: $isRequired);
        $errorReference = $multiSelectFieldContext->errorReference($errorId, $submissionName, $resolvedErrorKey);
    }

    $multiSelectAttributes = \Emaia\LaravelHotwire\Support\StimulusAttributes::merge([
        'data-slot' => $slotName,
        'data-controller' => 'multi-select',
        'data-multi-select-placeholder-value' => $placeholder,
        'data-multi-select-search-value' => $search ? 'true' : 'false',
        'data-multi-select-select-all-value' => $selectAll ? 'true' : 'false',
        'data-multi-select-select-all-text-value' => $selectAllText,
        'data-multi-select-deselect-all-text-value' => $deselectAllText,
        'data-multi-select-max-value' => $max,
        'data-multi-select-list-all-value' => $listAll ? 'true' : 'false',
        'data-multi-select-list-all-limit-value' => $listAllLimit,
        'data-multi-select-list-all-more-text-value' => $listAllMoreText,
        'data-multi-select-selected-text-value' => $selectedText,
        'data-multi-select-sort-selected-value' => $sortSelected ? 'true' : 'false',
        'data-multi-select-close-list-on-item-select-value' => $closeListOnItemSelect ? 'true' : 'false',
        'data-multi-select-required-value' => $isRequired ? 'true' : 'false',
        'data-multi-select-required-text-value' => $isRequired ? __('hotwire::ui.multi_select.required') : null,
        'data-multi-select-side-value' => $side,
        'data-multi-select-align-value' => $align,
        'data-multi-select-side-offset-value' => $sideOffset,
        'data-multi-select-align-offset-value' => $alignOffset,
        'data-multi-select-strategy-value' => $strategy,
        'data-multi-select-flip-value' => $flip ? 'true' : 'false',
        'data-multi-select-shift-value' => $shift ? 'true' : 'false',
    ], $attributes, $stimulus, except: ['required', 'auto-submit', 'auto-submit-delay'], protectedPrefixes: $internalPrefixes);

    $contentClassValue = trim($width.' '.$contentClass);
@endphp

<div {{ $multiSelectAttributes }}>
    <select
        data-slot="{{ $nativeSlotName }}"
        data-multi-select-target="select"
        @if ($submissionName) name="{{ $submissionName }}" @endif
        @if ($elementAction) data-action="{!! $elementAction !!}" @endif
        @if ($autoSubmitDelayParam !== null) data-auto-submit-delay-param="{{ $autoSubmitDelayParam }}" @endif
        multiple
        hidden
        tabindex="-1"
        aria-hidden="true"
    >
        @foreach ($options as $value => $label)
            <option value="{{ $value }}"@if (in_array((string) $value, $selectedSet, true)) selected @endif>{{ $label }}</option>
        @endforeach
    </select>

    <button
        type="button"
        id="{{ $resolvedId }}"
        data-slot="{{ $triggerSlotName }}"
        data-multi-select-target="trigger"
        data-action="multi-select#toggle keydown->multi-select#onTriggerKeydown"
        aria-haspopup="listbox"
        aria-expanded="false"
        data-multi-select-state="closed"
        aria-controls="{{ $contentId }}"
        @if ($errorReference) aria-describedby="{{ $errorReference }}" @endif
        @if ($hasErrors) aria-invalid="true" data-invalid @endif
        @if ($isRequired) aria-required="true" @endif
        @if ($triggerClass !== '') class="{{ $triggerClass }}" @endif
    >
        <span
            data-slot="{{ $valueSlotName }}"
            data-multi-select-target="value"
            @if ($selectedSummary !== $selectedFullSummary) title="{{ $selectedFullSummary }}" @endif
        >{{ $selectedSummary }}</span>
        <x-hw::icon name="chevron-down" data-slot="{{ $triggerIconSlotName }}" aria-hidden="true" />
    </button>

    <div
        id="{{ $contentId }}"
        data-slot="{{ $contentSlotName }}"
        data-multi-select-target="content"
        data-state="closed"
        data-motion="{{ $motion }}"
        data-side="{{ $side }}"
        data-align="{{ $align }}"
        hidden
        inert
        @if ($contentClassValue !== '') class="{{ $contentClassValue }}" @endif
    >
        @if ($search)
            <x-hw::input-group>
                <x-hw::input
                    name=""
                    id="{{ $resolvedId }}-search"
                    error-key=""
                    :old="false"
                    type="search"
                    :clear-tabbable="true"
                    data-slot="{{ $searchSlotName }}"
                    data-multi-select-target="search"
                    placeholder="{{ $searchPlaceholder }}"
                    aria-label="{{ $searchPlaceholder }}"
                />

                <x-hw::input-group.addon align="inline-start">
                    @isset($searchIcon)
                        {{ $searchIcon }}
                    @else
                        <svg
                            xmlns="http://www.w3.org/2000/svg"
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke="currentColor"
                            stroke-width="2"
                            stroke-linecap="round"
                            stroke-linejoin="round"
                            data-slot="{{ $searchIconSlotName }}"
                            aria-hidden="true"
                        >
                            <circle cx="11" cy="11" r="8" />
                            <path d="m21 21-4.3-4.3" />
                        </svg>
                    @endisset
                </x-hw::input-group.addon>
            </x-hw::input-group>
        @endif

        @if ($selectAll)
            <button
                type="button"
                data-slot="{{ $selectAllSlotName }}"
                data-multi-select-target="selectAll"
                aria-pressed="false"
                data-selected="false"
                data-indeterminate="false"
                tabindex="-1"
            >
                <span data-slot="{{ $indicatorSlotName }}" aria-hidden="true"></span>
                <span data-slot="{{ $optionTextSlotName }}">{{ $selectAllText }}</span>
            </button>
        @endif

        <div data-slot="{{ $listSlotName }}" data-multi-select-target="list" role="listbox" aria-multiselectable="true">
            @foreach ($options as $value => $label)
                @php $selected = in_array((string) $value, $selectedSet, true); @endphp
                <div
                    data-slot="{{ $optionSlotName }}"
                    data-multi-select-target="option"
                    data-value="{{ $value }}"
                    data-selected="{{ $selected ? 'true' : 'false' }}"
                    role="option"
                    aria-selected="{{ $selected ? 'true' : 'false' }}"
                    aria-disabled="false"
                    tabindex="-1"
                >
                    <span data-slot="{{ $indicatorSlotName }}" aria-hidden="true"></span>
                    <span data-slot="{{ $optionTextSlotName }}">{{ $label }}</span>
                </div>
            @endforeach
        </div>

        <div data-slot="{{ $emptySlotName }}" data-multi-select-target="empty" @if (count($options) > 0) hidden @endif>{{ $emptyText }}</div>
    </div>

    @if ($isRequired)
        <input
            type="text"
            data-slot="{{ $validationSlotName }}"
            data-multi-select-target="validation"
            value="{{ count($selectedSet) > 0 ? '1' : '' }}"
            required
            tabindex="-1"
            data-ignore-unsaved-change
            aria-hidden="true"
        />
    @endif
</div>
