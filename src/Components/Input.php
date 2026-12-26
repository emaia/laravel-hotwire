<?php

namespace Emaia\LaravelHotwire\Components;

use Emaia\LaravelHotwire\Components\BaseComponent as Component;
use Emaia\LaravelHotwire\Components\Concerns\StripsNullProps;
use Emaia\LaravelHotwire\Support\AutoSubmit;
use Emaia\LaravelHotwire\Support\ComponentId;
use Emaia\LaravelHotwire\Support\FieldKey;
use Emaia\LaravelHotwire\Support\MaskPresets;
use Illuminate\Contracts\Support\Htmlable;
use Illuminate\Support\Str;
use Illuminate\Support\ViewErrorBag;
use Illuminate\View\ComponentAttributeBag;

class Input extends Component
{
    use StripsNullProps;

    public const array SLOTS = [
        'wrapper' => ['name' => 'input-wrapper', 'kind' => 'structural'],
        'root' => ['name' => 'input', 'kind' => 'visual'],
        'clear-button' => ['name' => 'clear-input-button', 'kind' => 'visual'],
    ];

    /**
     * Configure the native control and its optional actions.
     *
     * @param  array{copied?: string}  $copyLabels  Confirmation text for the Copy Button.
     */
    public function __construct(
        public ?string $name = null,
        public ?string $id = null,
        public string $type = 'text',
        public mixed $value = null,
        public bool|string|null $checked = false,
        public ?string $errorKey = null,
        public bool $old = true,
        public ?bool $clearable = null,
        public bool $autoSelect = false,
        public ?string $mask = null,
        public bool|string $autoSubmit = false,
        public int|string|null $autoSubmitDelay = null,
        public string $class = '',
        public string $wrapperClass = '',
        public ?Htmlable $stimulus = null,
        public ?bool $clearTabbable = null,
        public bool $copyable = false,
        public ?string $copyLabel = null,
        public array $copyLabels = [],
    ) {
        $this->type = strtolower($type);
    }

    /** Render the native control and its stable text-input root. */
    public function render()
    {
        return view('hotwire::component-views.input', [
            'wrapperSlotName' => self::SLOTS['wrapper']['name'],
            'slotName' => self::SLOTS['root']['name'],
            'clearButtonSlotName' => self::SLOTS['clear-button']['name'],
        ]);
    }

    /** Resolve type-dependent integrations before exposing component data. */
    public function data(): array
    {
        $isCheckable = $this->isCheckable();
        $hasWrapper = $this->isTextLike();

        if ($isCheckable) {
            $this->autoSelect = false;
            $this->mask = null;
        }

        $this->copyable = $hasWrapper && $this->copyable;
        $this->clearable = $hasWrapper && ! $this->copyable && ($this->clearable ?? $this->type === 'search');
        $this->clearTabbable ??= $this->type !== 'search';

        $data = parent::data();
        $data['isCheckable'] = $isCheckable;
        $data['hasWrapper'] = $hasWrapper;
        $data['resolvedMask'] = $this->mask !== null ? MaskPresets::resolve($this->mask) : null;
        $data['internalPrefixes'] = array_values(array_filter([
            $this->clearable ? 'data-clear-input-' : null,
            $this->mask !== null ? 'data-input-mask-' : null,
            AutoSubmit::enabled($this->autoSubmit) ? 'data-auto-submit-' : null,
        ]));

        $data['compute'] = $this->computeResolved(...);

        return $this->stripNullProps($data, ['name', 'id', 'errorKey']);
    }

    /**
     * Resolve Field context and template attributes after @aware has run.
     *
     * @return array<string, mixed>
     */
    private function computeResolved(
        ?string $name,
        ?string $id,
        ?string $fieldId,
        ?string $errorKey,
        bool $required,
        ViewErrorBag $errorsBag,
        ComponentAttributeBag $attributes,
    ): array {
        $isCheckable = $this->isCheckable();
        $hasName = $name !== null && $name !== '';

        $baseId = $id ?: ($fieldId ?: ($hasName ? FieldKey::toId($name) : app(ComponentId::class)->next('hw-input')));
        $resolvedId = $baseId;

        $isGroupInput = $isCheckable
            && $this->value !== null
            && $this->value !== ''
            && ($this->type === 'radio' || ($hasName && str_ends_with($name, '[]')));

        if ($isGroupInput && $this->id === null) {
            $valueSlug = Str::slug((string) $this->value);
            if ($valueSlug !== '') {
                $resolvedId = $baseId.'-'.$valueSlug;
            }
        }

        $resolvedErrorKey = $errorKey ?: ($hasName ? FieldKey::toErrorKey($name) : '');
        $errorId = $baseId.'-error';

        if ($isCheckable) {
            $resolvedValue = $this->value;
            $isChecked = $this->isCheckedPropTruthy();

            if ($this->old && $resolvedErrorKey !== '' && session()->hasOldInput()) {
                $oldVal = session()->getOldInput($resolvedErrorKey);
                $htmlValue = (string) ($this->value ?? 'on');

                $isChecked = match (true) {
                    $this->type === 'radio' => (string) $oldVal === $htmlValue,
                    is_array($oldVal) => in_array($htmlValue, array_map('strval', $oldVal), true),
                    $this->value !== null => (string) $oldVal === $htmlValue,
                    default => $oldVal !== null,
                };
            }
        } else {
            $resolvedValue = ($this->old && $resolvedErrorKey !== '')
                ? old($resolvedErrorKey, $this->value)
                : $this->value;
            $isChecked = false;
        }

        $hasErrors = $resolvedErrorKey !== '' && $errorsBag->has($resolvedErrorKey);
        $isRequired = $attributes->has('required')
            ? $attributes->get('required') !== false
            : $required;

        $elementController = trim(implode(' ', array_filter([
            (! $isCheckable && $this->autoSelect) ? 'auto-select' : null,
            (! $isCheckable && $this->mask !== null) ? 'input-mask' : null,
        ])));
        $autoSubmitEvent = $isCheckable ? 'change' : 'input';
        $autoSubmitMode = $isCheckable ? 'submit' : 'debounced';
        $elementAction = trim(implode(' ', array_filter([
            AutoSubmit::action($this->autoSubmit, $autoSubmitEvent, $autoSubmitMode),
            (! $isCheckable && $this->clearable && AutoSubmit::enabled($this->autoSubmit))
                ? 'clear-input:cleared->auto-submit#submit'
                : null,
        ])));

        return [
            'copyDirection' => $this->copyDirection($attributes),
            'resolvedId' => $resolvedId,
            'resolvedErrorKey' => $resolvedErrorKey,
            'errorId' => $errorId,
            'resolvedValue' => $resolvedValue,
            'isChecked' => $isChecked,
            'hasErrors' => $hasErrors,
            'isRequired' => $isRequired,
            'elementController' => $elementController,
            'elementAction' => $elementAction !== '' ? $elementAction : null,
            'autoSubmitDelayParam' => AutoSubmit::delayParam($this->autoSubmit, $this->autoSubmitDelay, $autoSubmitMode),
        ];
    }

    /**
     * Resolve the wrapper direction that keeps the Copy Button over the padding reserved by the input.
     *
     * Return null for `auto`: it depends on the live value, so structural CSS reserves both sides instead.
     */
    private function copyDirection(ComponentAttributeBag $attributes): ?string
    {
        if (! $this->copyable) {
            return null;
        }

        $direction = strtolower((string) $attributes->get('dir'));

        return match (true) {
            in_array($direction, ['ltr', 'rtl'], true) => $direction,
            $direction === 'auto' => null,
            // Browsers default telephone inputs to LTR instead of inheriting the page direction.
            $this->type === 'tel' => 'ltr',
            default => null,
        };
    }

    private function isCheckable(): bool
    {
        return in_array($this->type, ['checkbox', 'radio'], true);
    }

    private function isTextLike(): bool
    {
        return ! in_array($this->type, [
            'hidden', 'checkbox', 'radio', 'range', 'color', 'file', 'button', 'submit', 'reset', 'image',
        ], true);
    }

    private function isCheckedPropTruthy(): bool
    {
        if (is_bool($this->checked)) {
            return $this->checked;
        }

        return filter_var($this->checked, FILTER_VALIDATE_BOOLEAN);
    }
}
