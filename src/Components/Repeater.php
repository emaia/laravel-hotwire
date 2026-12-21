<?php

namespace Emaia\LaravelHotwire\Components;

use Emaia\LaravelHotwire\Components\BaseComponent as Component;
use Emaia\LaravelHotwire\Support\DefaultText;
use Emaia\LaravelHotwire\Support\StimulusAttributes;
use Illuminate\Contracts\Support\Htmlable;
use Illuminate\View\ComponentAttributeBag;
use InvalidArgumentException;

class Repeater extends Component
{
    public const array SLOTS = [
        'root' => ['name' => 'repeater', 'kind' => 'structural'],
        'list' => ['name' => 'repeater-list', 'kind' => 'structural'],
        'item' => ['name' => 'repeater-item', 'kind' => 'structural'],
        'empty' => ['name' => 'repeater-empty', 'kind' => 'structural'],
        'status' => ['name' => 'repeater-status', 'kind' => 'structural'],
    ];

    private const array MESSAGES = ['added', 'removed', 'moved'];

    /** @var array<string, string> */
    public array $messages = [];

    /**
     * Repeat a group of fields that the user can add, remove and reorder.
     *
     * @param  array<string, mixed>  $labels  String overrides for the `added`, `removed` and `moved` announcements.
     *
     * @throws InvalidArgumentException If a limit, the placeholder or a label is invalid.
     */
    public function __construct(
        public ?string $name = null,
        public int $min = 0,
        public ?int $max = null,
        public string $placeholder = '__INDEX__',
        array $labels = [],
        public ?Htmlable $stimulus = null,
    ) {
        if ($min < 0) {
            throw new InvalidArgumentException('Repeater `min` must be zero or more.');
        }

        if ($max !== null && ($max < 1 || $max < $min)) {
            throw new InvalidArgumentException('Repeater `max` must be at least 1 and not less than `min`.');
        }

        if (trim($placeholder) === '') {
            throw new InvalidArgumentException('Repeater `placeholder` must not be empty.');
        }

        foreach (self::MESSAGES as $key) {
            $this->messages[$key] = DefaultText::get("repeater.{$key}");
        }

        foreach (array_intersect_key($labels, $this->messages) as $key => $text) {
            if (! is_string($text)) {
                throw new InvalidArgumentException("Repeater `labels.{$key}` must be a string.");
            }

            $this->messages[$key] = $text;
        }
    }

    public function render()
    {
        return view('hotwire::component-views.repeater', [
            'statusSlotName' => self::SLOTS['status']['name'],
        ]);
    }

    public function data(): array
    {
        $data = parent::data();
        $data['compute'] = $this->computeResolved(...);

        return $data;
    }

    /** @return array<string, mixed> */
    private function computeResolved(ComponentAttributeBag $attributes): array
    {
        return [
            'repeaterAttributes' => StimulusAttributes::merge([
                'data-slot' => self::SLOTS['root']['name'],
                'data-controller' => 'repeater',
                'data-repeater-min-value' => $this->min > 0 ? $this->min : null,
                'data-repeater-max-value' => $this->max,
                'data-repeater-placeholder-value' => $this->placeholder === '__INDEX__' ? null : $this->placeholder,
                'data-repeater-added-message-value' => $this->messages['added'],
                'data-repeater-removed-message-value' => $this->messages['removed'],
                'data-repeater-moved-message-value' => $this->messages['moved'],
            ], $attributes, $this->stimulus, except: ['labels'], protectedPrefixes: ['data-repeater-']),
        ];
    }
}
