<?php

namespace Emaia\LaravelHotwire\Components\Repeater;

use Emaia\LaravelHotwire\Components\BaseComponent as Component;
use Emaia\LaravelHotwire\Support\DefaultText;
use InvalidArgumentException;

class Move extends Component
{
    /**
     * Render the button that moves the item it sits in one position up or down.
     *
     * @throws InvalidArgumentException If the direction is not `up` or `down`.
     */
    public function __construct(
        public string $direction,
        public ?string $label = null,
        public string $variant = 'ghost',
        public ?string $size = null,
    ) {
        if (! in_array($direction, ['up', 'down'], true)) {
            throw new InvalidArgumentException('Repeater move `direction` must be `up` or `down`.');
        }

        $this->label ??= DefaultText::get("repeater.move_{$direction}");
    }

    public function render()
    {
        $up = $this->direction === 'up';

        return view('hotwire::component-views.repeater-control', [
            'target' => $up ? 'moveUp' : 'moveDown',
            'action' => $up ? 'repeater#moveUp' : 'repeater#moveDown',
            'icon' => $up ? 'arrow-up' : 'arrow-down',
        ]);
    }
}
