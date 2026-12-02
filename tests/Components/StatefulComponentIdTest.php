<?php

use Emaia\LaravelHotwire\Components\Accordion;
use Emaia\LaravelHotwire\Components\AlertDialog;
use Emaia\LaravelHotwire\Components\Carousel;
use Emaia\LaravelHotwire\Components\Drawer;
use Emaia\LaravelHotwire\Components\Dropdown;
use Emaia\LaravelHotwire\Components\FileUpload;
use Emaia\LaravelHotwire\Components\HoverCard;
use Emaia\LaravelHotwire\Components\Modal;
use Emaia\LaravelHotwire\Components\MultiSelect;
use Emaia\LaravelHotwire\Components\Popover;
use Emaia\LaravelHotwire\Components\ReadMore;
use Emaia\LaravelHotwire\Components\RichText;
use Emaia\LaravelHotwire\Components\Sheet;
use Emaia\LaravelHotwire\Components\Tabs;
use Illuminate\Database\Eloquent\Model;

class StatefulComponentIdRecord extends Model {}

it('derives stateful component ids from a model', function (Closure $make, string $property, string $prefix) {
    $record = new StatefulComponentIdRecord;
    $record->id = 42;
    $component = $make($record);

    expect($component->{$property})->toBe(dom_id($record, $prefix));
})->with([
    'accordion' => [fn (object $id) => new Accordion(id: $id), 'accordionId', 'accordion'],
    'alert dialog' => [fn (object $id) => new AlertDialog(id: $id), 'id', 'alert'],
    'carousel' => [fn (object $id) => new Carousel(id: $id), 'id', 'carousel'],
    'drawer' => [fn (object $id) => new Drawer(id: $id), 'id', 'drawer'],
    'dropdown' => [fn (object $id) => new Dropdown(id: $id), 'id', 'dropdown'],
    'file upload' => [fn (object $id) => new FileUpload(id: $id, url: '/uploads'), 'id', 'file-upload'],
    'hover card' => [fn (object $id) => new HoverCard(id: $id), 'id', 'hover-card'],
    'modal' => [fn (object $id) => new Modal(id: $id), 'id', 'modal'],
    'multi select' => [fn (object $id) => new MultiSelect(id: $id), 'id', 'multi-select'],
    'popover' => [fn (object $id) => new Popover(id: $id), 'id', 'popover'],
    'read more' => [fn (object $id) => new ReadMore(id: $id), 'readMoreId', 'read-more'],
    'rich text' => [fn (object $id) => new RichText(id: $id), 'id', 'rich-text'],
    'sheet' => [fn (object $id) => new Sheet(id: $id), 'id', 'sheet'],
    'tabs' => [fn (object $id) => new Tabs(id: $id), 'tabsId', 'tabs'],
]);

it('passes a model through the Blade id prop', function () {
    $record = new StatefulComponentIdRecord;
    $record->id = 42;
    $html = (string) $this->blade('<x-hw::modal :id="$record">Content</x-hw::modal>', compact('record'));

    expect($html)->toContain('id="'.dom_id($record, 'modal').'"');
});

it('keeps automatic ids unique in one response and stable in a fresh scope', function () {
    $template = '<x-hw::modal>First</x-hw::modal><x-hw::modal>Second</x-hw::modal>';

    app()->forgetScopedInstances();
    $first = (string) $this->blade($template);

    app()->forgetScopedInstances();
    $second = (string) $this->blade($template);

    expect($first)->toContain('id="hw-modal-page-1"', 'id="hw-modal-page-2"')
        ->and($second)->toBe($first);
});

it('uses one package namespace for automatic stateful component ids', function (Closure $make, string $property, string $prefix) {
    app()->forgetScopedInstances();

    expect($make()->{$property})->toBe("hw-{$prefix}-page-1");
})->with([
    'accordion' => [fn () => new Accordion, 'accordionId', 'accordion'],
    'alert dialog' => [fn () => new AlertDialog, 'id', 'alert'],
    'carousel' => [fn () => new Carousel, 'id', 'carousel'],
    'drawer' => [fn () => new Drawer, 'id', 'drawer'],
    'dropdown' => [fn () => new Dropdown, 'id', 'dropdown'],
    'hover card' => [fn () => new HoverCard, 'id', 'hover-card'],
    'modal' => [fn () => new Modal, 'id', 'modal'],
    'popover' => [fn () => new Popover, 'id', 'popover'],
    'read more' => [fn () => new ReadMore, 'readMoreId', 'read-more'],
    'sheet' => [fn () => new Sheet, 'id', 'sheet'],
    'tabs' => [fn () => new Tabs, 'tabsId', 'tabs'],
]);

it('preserves the Carousel empty-string id behavior', function () {
    expect((new Carousel(id: ''))->id)->toBe('');
});

it('routes Carousel model ids through the shared stable-key rules', function () {
    $record = new StatefulComponentIdRecord;

    expect(fn () => new Carousel(id: $record))
        ->toThrow(InvalidArgumentException::class, 'Component id models must have a stable key.');

    $record->id = 0;

    expect((new Carousel(id: $record))->id)
        ->toBe(dom_class($record, 'carousel').'_0');
});

// --- Frame-backed overlay hosts ---

it('derives a frame-backed overlay host id from its frame', function (Closure $make, string $prefix) {
    app()->forgetScopedInstances();

    expect($make('modal')->id)->toBe("hw-{$prefix}-host-modal")
        ->and($make('settings panel')->id)->toBe("hw-{$prefix}-host-settings-panel");
})->with([
    'modal' => [fn (string $frame) => new Modal(frame: $frame), 'modal'],
    'sheet' => [fn (string $frame) => new Sheet(frame: $frame), 'sheet'],
    'drawer' => [fn (string $frame) => new Drawer(frame: $frame), 'drawer'],
]);

it('keeps a layout overlay host id stable when the page renders a different number of overlays', function () {
    $layout = '@foreach (range(1, $count) as $index)<x-hw::modal>Page {{ $index }}</x-hw::modal>@endforeach'
        .'<x-hw::modal frame="modal" />';

    app()->forgetScopedInstances();
    $before = (string) $this->blade($layout, ['count' => 1]);

    app()->forgetScopedInstances();
    $after = (string) $this->blade($layout, ['count' => 3]);

    expect($before)->toContain('id="hw-modal-host-modal"', 'id="hw-modal-page-1"')
        ->and($after)->toContain('id="hw-modal-host-modal"', 'id="hw-modal-page-3"')
        ->not->toContain('id="hw-modal-page-4"');
});

it('lets an explicit or model id override the frame-derived host id', function () {
    $record = new StatefulComponentIdRecord;
    $record->id = 42;

    expect((new Modal(id: 'modal-shell', frame: 'modal'))->id)->toBe('modal-shell')
        ->and((new Sheet(id: $record, frame: 'settings-panel'))->id)->toBe(dom_id($record, 'sheet'));
});
