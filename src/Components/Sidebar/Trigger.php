<?php

namespace Emaia\LaravelHotwire\Components\Sidebar;

use Emaia\LaravelHotwire\Components\BaseComponent as Component;
use Emaia\LaravelHotwire\Components\Sidebar;
use Emaia\LaravelHotwire\Support\DefaultText;

class Trigger extends Component
{
    public function __construct(
        public string $label = 'Toggle Sidebar',
    ) {
        $this->label = DefaultText::translate($this->label, 'sidebar.toggle');
    }

    public function render()
    {
        return view('hotwire::component-views.sidebar-trigger', [
            'slotName' => Sidebar::SLOTS['trigger']['name'],
        ]);
    }
}
