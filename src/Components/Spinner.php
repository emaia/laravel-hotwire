<?php

namespace Emaia\LaravelHotwire\Components;

use Emaia\LaravelHotwire\Components\BaseComponent as Component;
use InvalidArgumentException;

class Spinner extends Component
{
    public const array SLOTS = [
        'root' => ['name' => 'spinner', 'kind' => 'visual'],
    ];

    private const array BUSY_WHEN = ['form', 'frame', 'visit', 'self'];

    public function __construct(
        public ?string $busyWhen = null,
    ) {
        if ($this->busyWhen !== null) {
            $this->busyWhen = strtolower(trim($this->busyWhen));
        }

        if ($this->busyWhen !== null && ! in_array($this->busyWhen, self::BUSY_WHEN, true)) {
            throw new InvalidArgumentException('Spinner [busy-when] must be form, frame, visit or self.');
        }
    }

    public function render()
    {
        return view('hotwire::component-views.spinner', [
            'slotName' => self::SLOTS['root']['name'],
        ]);
    }
}
