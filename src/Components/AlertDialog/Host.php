<?php

namespace Emaia\LaravelHotwire\Components\AlertDialog;

use Emaia\LaravelHotwire\Components\AlertDialog;
use Emaia\LaravelHotwire\Support\DefaultText;

class Host extends AlertDialog
{
    /** @return array<string, mixed> */
    public function data(): array
    {
        if (trim($this->title) === '') {
            $this->title = DefaultText::get('alert_dialog.title');
        }

        if ($this->overlayLabelContext->titleId() === null) {
            $this->overlayLabelContext->register(AlertDialog::SLOTS['title']['name']);
        }

        if ($this->overlayLabelContext->descriptionId() === null) {
            $this->overlayLabelContext->register(AlertDialog::SLOTS['description']['name']);
        }

        return [
            ...parent::data(),
            'alertDialogHost' => true,
            'alertDialogShared' => true,
        ];
    }
}
