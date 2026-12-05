<?php

namespace Emaia\LaravelHotwire\Components;

use Emaia\LaravelHotwire\Components\BaseComponent as Component;

class Tooltip extends Component
{
    public const array SLOTS = [
        'root' => ['name' => 'tooltip', 'kind' => 'visual'],
        'arrow' => ['name' => 'tooltip-arrow', 'kind' => 'visual'],
    ];

    /** Render the source template; `confirmation` marks it as the text `tooltip#confirm` shows. */
    public function __construct(public bool $confirmation = false) {}

    public function render()
    {
        return view('hotwire::component-views.tooltip', [
            'slotName' => self::SLOTS['root']['name'],
            'arrowSlotName' => self::SLOTS['arrow']['name'],
        ]);
    }
}
