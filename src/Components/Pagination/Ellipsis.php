<?php

namespace Emaia\LaravelHotwire\Components\Pagination;

use Emaia\LaravelHotwire\Components\BaseComponent as Component;
use Emaia\LaravelHotwire\Components\Pagination;
use Emaia\LaravelHotwire\Support\DefaultText;

class Ellipsis extends Component
{
    public function __construct(
        public string $label = 'More pages',
    ) {
        $this->label = DefaultText::translate($this->label, 'pagination.more_pages');
    }

    public function render()
    {
        return view('hotwire::component-views.pagination-ellipsis', [
            'slotName' => Pagination::SLOTS['ellipsis']['name'],
        ]);
    }
}
