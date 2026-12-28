<?php

namespace Emaia\LaravelHotwire\Components;

use Emaia\LaravelHotwire\Components\BaseComponent as Component;
use Emaia\LaravelHotwire\Components\Concerns\StripsNullProps;
use Emaia\LaravelHotwire\Support\AutoSubmit;
use Emaia\LaravelHotwire\Support\ComponentId;
use Emaia\LaravelHotwire\Support\FieldKey;
use Illuminate\Support\ViewErrorBag;
use Illuminate\View\ComponentAttributeBag;

class Select extends Component
{
    use StripsNullProps;

    public const array SLOTS = [
        'wrapper' => ['name' => 'select-wrapper', 'kind' => 'visual'],
        'root' => ['name' => 'select', 'kind' => 'visual'],
        'icon' => ['name' => 'select-icon', 'kind' => 'visual'],
    ];

    /**
     * Render a native select with optional per-value restrictions.
     *
     * @param  array<int|string, string>  $options
     * @param  array<int|string, int|string>  $disabledOptions  Values to disable, excluding the empty choice.
     */
    public function __construct(
        public ?string $name = null,
        public ?string $id = null,
        public array $options = [],
        public mixed $selected = null,
        public ?string $errorKey = null,
        public bool $old = true,
        public ?string $placeholder = null,
        public bool $nullable = false,
        public bool|string $autoSubmit = false,
        public int|string|null $autoSubmitDelay = null,
        public string $class = '',
        public array $disabledOptions = [],
    ) {}

    public function render()
    {
        return view('hotwire::component-views.select', [
            'wrapperSlotName' => self::SLOTS['wrapper']['name'],
            'slotName' => self::SLOTS['root']['name'],
            'iconSlotName' => self::SLOTS['icon']['name'],
        ]);
    }

    public function data(): array
    {
        $data = parent::data();
        $data['internalPrefixes'] = AutoSubmit::enabled($this->autoSubmit) ? ['data-auto-submit-'] : [];
        $data['compute'] = $this->computeResolved(...);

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

        $resolvedId = $id ?: ($hasName ? FieldKey::toId($name) : app(ComponentId::class)->next('hw-select'));
        $resolvedErrorKey = $errorKey ?: ($hasName ? FieldKey::toErrorKey($name) : '');
        $errorId = $resolvedId.'-error';

        $resolvedSelected = ($this->old && $resolvedErrorKey !== '')
            ? old($resolvedErrorKey, $this->selected)
            : $this->selected;

        $isMultiple = $attributes->has('multiple') && $attributes->get('multiple') !== false;

        if ($isMultiple) {
            $resolvedSelected = match (true) {
                is_array($resolvedSelected) => $resolvedSelected,
                $resolvedSelected === null || $resolvedSelected === '' => [],
                default => [$resolvedSelected],
            };
            $selectedSet = array_map('strval', $resolvedSelected);
            $placeholderSelected = false;
        } else {
            $selectedSet = [];
            $placeholderSelected = $resolvedSelected === '' || $resolvedSelected === null;
        }

        $hasErrors = $resolvedErrorKey !== '' && $errorsBag->has($resolvedErrorKey);
        $isRequired = $attributes->has('required')
            ? $attributes->get('required') !== false
            : $required;

        return [
            'resolvedId' => $resolvedId,
            'resolvedErrorKey' => $resolvedErrorKey,
            'errorId' => $errorId,
            'resolvedSelected' => $resolvedSelected,
            'isMultiple' => $isMultiple,
            'selectedSet' => $selectedSet,
            'disabledSet' => array_fill_keys($this->disabledOptions, true),
            'placeholderSelected' => $placeholderSelected,
            'hasErrors' => $hasErrors,
            'isRequired' => $isRequired,
            'elementAction' => AutoSubmit::action($this->autoSubmit, 'change', 'submit'),
            'autoSubmitDelayParam' => AutoSubmit::delayParam($this->autoSubmit, $this->autoSubmitDelay, 'submit'),
        ];
    }
}
