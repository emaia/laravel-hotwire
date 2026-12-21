<?php

namespace Emaia\LaravelHotwire\Components\Repeater;

use Emaia\LaravelHotwire\Components\BaseComponent as Component;
use Emaia\LaravelHotwire\Components\Repeater;

class EmptyState extends Component
{
    public function render()
    {
        return view('hotwire::component-views.repeater-empty', [
            'slotName' => Repeater::SLOTS['empty']['name'],
        ]);
    }
}
