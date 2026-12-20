<?php

namespace Emaia\LaravelHotwire\Components\Form;

use Emaia\LaravelHotwire\Components\BaseComponent as Component;
use Emaia\LaravelHotwire\Support\DefaultText;
use Illuminate\Contracts\Support\Htmlable;

class Failure extends Component
{
    /** Tell the user a submission got no answer, which Turbo would otherwise leave unsaid. */
    public function __construct(
        public ?string $title = null,
        public string $variant = 'destructive',
        public ?Htmlable $stimulus = null,
    ) {
        $this->title ??= DefaultText::get('form.failure_title');
    }

    public function render()
    {
        return view('hotwire::component-views.form-failure', [
            'defaultDescription' => DefaultText::get('form.failure'),
        ]);
    }
}
