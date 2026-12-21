<?php

namespace Emaia\LaravelHotwire\Components\Repeater;

use Emaia\LaravelHotwire\Components\BaseComponent as Component;
use Emaia\LaravelHotwire\Support\DefaultText;

class Remove extends Component
{
    /** Render the button that removes the item it sits in. */
    public function __construct(
        public ?string $label = null,
        public string $variant = 'ghost',
        public ?string $size = null,
    ) {
        $this->label ??= DefaultText::get('repeater.remove');
    }

    public function render()
    {
        return view('hotwire::component-views.repeater-control', [
            'target' => 'remove',
            'action' => 'repeater#remove',
            'icon' => 'trash-2',
        ]);
    }
}
