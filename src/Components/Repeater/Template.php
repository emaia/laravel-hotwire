<?php

namespace Emaia\LaravelHotwire\Components\Repeater;

use Emaia\LaravelHotwire\Components\BaseComponent as Component;

class Template extends Component
{
    public function render()
    {
        return view('hotwire::component-views.repeater-template');
    }
}
