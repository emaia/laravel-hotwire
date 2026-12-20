<?php

namespace Emaia\LaravelHotwire\Components\Repeater;

use Emaia\LaravelHotwire\Components\BaseComponent as Component;
use Emaia\LaravelHotwire\Components\Repeater;

class ItemList extends Component
{
    public function render()
    {
        return view('hotwire::component-views.repeater-list', [
            'slotName' => Repeater::SLOTS['list']['name'],
        ]);
    }
}
