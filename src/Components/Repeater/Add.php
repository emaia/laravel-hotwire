<?php

namespace Emaia\LaravelHotwire\Components\Repeater;

use Emaia\LaravelHotwire\Components\BaseComponent as Component;
use Emaia\LaravelHotwire\Support\DefaultText;

class Add extends Component
{
    /** Render the button that appends a new item from the template. */
    public function __construct(
        public string $variant = 'outline',
        public string $size = 'default',
    ) {}

    public function render()
    {
        return view('hotwire::component-views.repeater-add', [
            'defaultText' => DefaultText::get('repeater.add'),
        ]);
    }
}
