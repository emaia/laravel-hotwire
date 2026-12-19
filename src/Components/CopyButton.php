<?php

namespace Emaia\LaravelHotwire\Components;

use Emaia\LaravelHotwire\Components\BaseComponent as Component;
use Emaia\LaravelHotwire\Support\DefaultText;
use Illuminate\Contracts\Support\Htmlable;
use Illuminate\Contracts\View\View;
use InvalidArgumentException;

class CopyButton extends Component
{
    public const array SLOTS = [
        'root' => ['name' => 'copy-button', 'kind' => 'structural'],
        'icon' => ['name' => 'copy-button-icon', 'kind' => 'structural'],
        'status' => ['name' => 'copy-button-status', 'kind' => 'structural'],
    ];

    /**
     * Copy a value, or the text of another element, from a button that confirms the copy.
     *
     * @param  array<string, mixed>  $labels  String override for `copied`.
     *
     * @throws InvalidArgumentException If the source, duration or a label is invalid.
     */
    public function __construct(
        public ?string $value = null,
        public ?string $from = null,
        public ?string $label = null,
        public array $labels = [],
        public int $duration = 2000,
        public string $variant = 'ghost',
        public ?string $size = null,
        public ?string $tooltipSide = null,
        public ?string $tooltipAlign = null,
        public ?Htmlable $stimulus = null,
    ) {
        if (($value === null) === ($from === null)) {
            throw new InvalidArgumentException('Copy Button needs either `value` or `from`.');
        }

        if ($from !== null && trim($from) === '') {
            throw new InvalidArgumentException('Copy Button `from` must be a selector.');
        }

        if ($duration < 1 || $duration > 2_147_483_647) {
            throw new InvalidArgumentException('Copy Button `duration` must be between 1 and 2147483647.');
        }

        $this->from = $from === null ? null : trim($from);
        $this->label ??= DefaultText::get('copy_button.copy');
        $this->labels = ['copied' => DefaultText::get('copy_button.copied')];
        foreach (array_intersect_key($labels, $this->labels) as $key => $text) {
            if (! is_string($text)) {
                throw new InvalidArgumentException("Copy Button `labels.{$key}` must be a string.");
            }

            $this->labels[$key] = $text;
        }
    }

    public function render(): View
    {
        return view('hotwire::component-views.copy-button', [
            'slotNames' => array_map(static fn (array $slot): string => $slot['name'], self::SLOTS),
        ]);
    }
}
