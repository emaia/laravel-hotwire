<?php

namespace Emaia\LaravelHotwire\Components;

use Emaia\LaravelHotwire\Components\BaseComponent as Component;
use Emaia\LaravelHotwire\Support\DefaultText;
use Illuminate\Contracts\Support\Htmlable;

class BackToTop extends Component
{
    public const array SLOTS = [
        'root' => ['name' => 'back-to-top', 'kind' => 'visual'],
    ];

    public function __construct(
        public int $threshold = 400,
        public string $label = 'Back to top',
        public string $icon = 'chevron-up',
        public string $variant = 'default',
        public string $size = 'icon-lg',
        public ?Htmlable $stimulus = null,
    ) {
        $this->label = DefaultText::translate($this->label, 'back_to_top');
    }

    public function render()
    {
        return view('hotwire::component-views.back-to-top', [
            'slotName' => self::SLOTS['root']['name'],
        ]);
    }
}
