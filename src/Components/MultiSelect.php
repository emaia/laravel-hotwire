<?php

namespace Emaia\LaravelHotwire\Components;

use Emaia\LaravelHotwire\Components\BaseComponent as Component;
use Emaia\LaravelHotwire\Components\Concerns\StripsNullProps;
use Emaia\LaravelHotwire\Support\AutoSubmit;
use Emaia\LaravelHotwire\Support\ComponentId;
use Emaia\LaravelHotwire\Support\DefaultText;
use Emaia\LaravelHotwire\Support\FieldContext;
use Emaia\LaravelHotwire\Support\FieldKey;
use Emaia\LaravelHotwire\Support\OptionPairs;
use Illuminate\Contracts\Support\Htmlable;
use Illuminate\Support\ViewErrorBag;
use Illuminate\View\ComponentAttributeBag;

class MultiSelect extends Component
{
    use StripsNullProps;

    public const array SLOTS = [
        'root' => ['name' => 'multi-select', 'kind' => 'visual'],
        'native' => ['name' => 'multi-select-native', 'kind' => 'visual'],
        'validation' => ['name' => 'multi-select-validation', 'kind' => 'visual'],
        'trigger' => ['name' => 'multi-select-trigger', 'kind' => 'visual'],
        'value' => ['name' => 'multi-select-value', 'kind' => 'visual'],
        'trigger-icon' => ['name' => 'multi-select-trigger-icon', 'kind' => 'visual'],
        'content' => ['name' => 'multi-select-content', 'kind' => 'visual'],
        'search' => ['name' => 'multi-select-search', 'kind' => 'visual'],
        'search-icon' => ['name' => 'multi-select-search-icon', 'kind' => 'visual'],
        'select-all' => ['name' => 'multi-select-select-all', 'kind' => 'visual'],
        'indicator' => ['name' => 'multi-select-indicator', 'kind' => 'visual'],
        'option-text' => ['name' => 'multi-select-option-text', 'kind' => 'visual'],
        'list' => ['name' => 'multi-select-list', 'kind' => 'visual'],
        'option' => ['name' => 'multi-select-option', 'kind' => 'visual'],
        'empty' => ['name' => 'multi-select-empty', 'kind' => 'visual'],
    ];

    /** @param array<int|string, string> $options */
    public function __construct(
        public ?string $name = null,
        public string|object|null $id = null,
        public array $options = [],
        public array $selected = [],
        public ?string $errorKey = null,
        public bool $old = true,
        public string $placeholder = 'Select options',
        public bool $search = true,
        public string $searchPlaceholder = 'Search...',
        public string $emptyText = 'No options found.',
        public bool $selectAll = false,
        public string $selectAllText = 'Select all',
        public string $deselectAllText = 'Clear all',
        public int|string|null $max = null,
        public bool $listAll = false,
        public int|string|null $listAllLimit = 3,
        public string $listAllMoreText = '+:count more',
        public bool $sortSelected = false,
        public bool $closeListOnItemSelect = false,
        public string $side = 'bottom',
        public string $align = 'start',
        public int|float|string $sideOffset = 4,
        public int|float|string $alignOffset = 0,
        public string $strategy = 'fixed',
        public bool $flip = true,
        public bool $shift = true,
        public string $motion = 'default',
        public string $width = '',
        public string $triggerClass = '',
        public string $contentClass = '',
        public ?Htmlable $stimulus = null,
        public bool|string $autoSubmit = false,
        public int|string|null $autoSubmitDelay = null,
        // Appended, not grouped with list-all-more-text: an earlier slot shifts every positional argument.
        public string $selectedText = ':count selected',
    ) {
        $this->placeholder = DefaultText::translate($this->placeholder, 'multi_select.placeholder');
        $this->searchPlaceholder = DefaultText::translate($this->searchPlaceholder, 'multi_select.search');
        $this->emptyText = DefaultText::translate($this->emptyText, 'multi_select.empty');
        $this->selectAllText = DefaultText::translate($this->selectAllText, 'multi_select.select_all');
        $this->deselectAllText = DefaultText::translate($this->deselectAllText, 'multi_select.clear_all');
        $this->listAllMoreText = DefaultText::translate($this->listAllMoreText, 'multi_select.more');
        $this->selectedText = DefaultText::translate($this->selectedText, 'multi_select.selected');
        if (is_object($this->id)) {
            $this->id = app(ComponentId::class)->resolve($this->id, 'hw-multi-select', 'multi-select');
        }

        $this->options = OptionPairs::normalize($options);

        $this->side = $this->oneOf($this->side, ['top', 'right', 'bottom', 'left'], 'bottom');
        $this->align = $this->oneOf($this->align, ['start', 'center', 'end'], 'start');
        $this->strategy = $this->oneOf($this->strategy, ['absolute', 'fixed'], 'fixed');
        $this->motion = $this->oneOf($this->motion, ['default', 'none'], 'default');
        $this->sideOffset = $this->number($this->sideOffset, 4);
        $this->alignOffset = $this->number($this->alignOffset, 0);
        $this->listAllLimit = $this->wholeNumber($this->listAllLimit, 3);
    }

    public function render()
    {
        return view('hotwire::component-views.multi-select', [
            'slotName' => self::SLOTS['root']['name'],
            'nativeSlotName' => self::SLOTS['native']['name'],
            'validationSlotName' => self::SLOTS['validation']['name'],
            'triggerSlotName' => self::SLOTS['trigger']['name'],
            'valueSlotName' => self::SLOTS['value']['name'],
            'triggerIconSlotName' => self::SLOTS['trigger-icon']['name'],
            'contentSlotName' => self::SLOTS['content']['name'],
            'searchSlotName' => self::SLOTS['search']['name'],
            'searchIconSlotName' => self::SLOTS['search-icon']['name'],
            'selectAllSlotName' => self::SLOTS['select-all']['name'],
            'indicatorSlotName' => self::SLOTS['indicator']['name'],
            'optionTextSlotName' => self::SLOTS['option-text']['name'],
            'listSlotName' => self::SLOTS['list']['name'],
            'optionSlotName' => self::SLOTS['option']['name'],
            'emptySlotName' => self::SLOTS['empty']['name'],
        ]);
    }

    public function data(): array
    {
        $data = parent::data();
        $data['compute'] = $this->computeResolved(...);
        $data['internalPrefixes'] = AutoSubmit::enabled($this->autoSubmit)
            ? ['data-multi-select-', 'data-auto-submit-']
            : ['data-multi-select-'];
        $data['multiSelectFieldContext'] = FieldContext::consumeControl();
        $data['fieldControlContext'] = null;

        return $this->stripNullProps($data, ['name', 'id', 'errorKey']);
    }

    /**
     * @return array<string, mixed>
     */
    private function computeResolved(
        ?string $name,
        ?string $id,
        ?string $errorKey,
        bool $required,
        ViewErrorBag $errorsBag,
        ComponentAttributeBag $attributes,
    ): array {
        $hasName = $name !== null && $name !== '';
        $submissionName = $hasName && ! str_ends_with($name, '[]') ? $name.'[]' : $name;
        $fieldName = $hasName ? $submissionName : null;

        $resolvedId = $id ?: ($hasName ? FieldKey::toId($submissionName) : app(ComponentId::class)->next('hw-multi-select'));
        $resolvedErrorKey = $errorKey ?: ($hasName ? FieldKey::toErrorKey($submissionName) : '');
        $errorId = $resolvedId.'-error';
        $contentId = $resolvedId.'-content';

        $resolvedSelected = $this->old && $resolvedErrorKey !== ''
            ? old($resolvedErrorKey, $this->selected)
            : $this->selected;

        if (! is_array($resolvedSelected)) {
            $resolvedSelected = $resolvedSelected !== null ? [$resolvedSelected] : [];
        }

        $selectedSet = array_map('strval', $resolvedSelected);
        $selectedLabels = [];

        foreach ($this->options as $value => $label) {
            if (in_array((string) $value, $selectedSet, true)) {
                $selectedLabels[] = $label;
            }
        }

        $hasErrors = $resolvedErrorKey !== '' && $errorsBag->has($resolvedErrorKey);
        $isRequired = $attributes->has('required')
            ? $attributes->get('required') !== false
            : $required;

        return [
            'resolvedId' => $resolvedId,
            'submissionName' => $fieldName,
            'resolvedErrorKey' => $resolvedErrorKey,
            'errorId' => $errorId,
            'contentId' => $contentId,
            'selectedSet' => $selectedSet,
            'selectedLabels' => $selectedLabels,
            'selectedSummary' => $this->summary($selectedLabels),
            'selectedFullSummary' => $this->fullSummary($selectedLabels),
            'hasErrors' => $hasErrors,
            'isRequired' => $isRequired,
            'elementAction' => AutoSubmit::action($this->autoSubmit, 'change', 'submit'),
            'autoSubmitDelayParam' => AutoSubmit::delayParam($this->autoSubmit, $this->autoSubmitDelay, 'submit'),
        ];
    }

    /** @param string[] $allowed */
    private function oneOf(string $value, array $allowed, string $default): string
    {
        return in_array($value, $allowed, true) ? $value : $default;
    }

    private function number(int|float|string $value, int|float $default): string
    {
        if (! is_numeric($value)) {
            return (string) $default;
        }

        $formatted = rtrim(rtrim(number_format((float) $value, 4, '.', ''), '0'), '.');

        return $formatted === '-0' || $formatted === '' ? '0' : $formatted;
    }

    private function wholeNumber(int|string|null $value, int $default): int
    {
        if (! is_numeric($value)) {
            return $default;
        }

        return max(0, (int) $value);
    }

    /** @param string[] $labels */
    private function summary(array $labels): string
    {
        $count = count($labels);

        if ($count === 0) {
            return $this->placeholder;
        }

        if ($this->listAll) {
            $limit = (int) $this->listAllLimit;

            if ($limit > 0 && $count > $limit) {
                return implode(', ', array_slice($labels, 0, $limit)).', '.$this->formatCountText($this->listAllMoreText, $count - $limit);
            }

            return $this->fullSummary($labels);
        }

        return $this->formatCountText($this->selectedText, $count);
    }

    /** @param string[] $labels */
    private function fullSummary(array $labels): string
    {
        return $labels === [] ? $this->placeholder : implode(', ', $labels);
    }

    /** Fill `:count`, choosing between `singular|plural` forms when the text offers both. */
    private function formatCountText(string $text, int $count): string
    {
        $forms = explode('|', $text, 2);
        $form = count($forms) === 2 && $count !== 1 ? $forms[1] : $forms[0];

        return str_replace(':count', (string) $count, $form);
    }
}
