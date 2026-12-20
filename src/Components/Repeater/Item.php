<?php

namespace Emaia\LaravelHotwire\Components\Repeater;

use Emaia\LaravelHotwire\Components\BaseComponent as Component;
use Emaia\LaravelHotwire\Components\Repeater;

class Item extends Component
{
    /** Wrap one repeated group of fields, keyed by the index its field names use. */
    public function __construct(
        public string|int|null $index = null,
    ) {}

    public function render()
    {
        return view('hotwire::component-views.repeater-item', [
            'slotName' => Repeater::SLOTS['item']['name'],
        ]);
    }
}
