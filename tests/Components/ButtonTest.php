<?php

use Emaia\LaravelHotwire\Registry\HotwireRegistry;
use Illuminate\Database\Eloquent\Model;
use Illuminate\View\ViewException;

class ButtonFrameRecord extends Model
{
    protected $guarded = [];
}

// --- Rendering basics ---

it('renders a native <button> element with the default type', function () {
    $view = $this->blade('<x-hw::button>Save</x-hw::button>');

    $view->assertSee('<button', false)
        ->assertSee('type="button"', false)
        ->assertSee('</button>', false);
    $view->assertSeeText('Save');
});

it('honours the type prop', function () {
    $view = $this->blade('<x-hw::button type="submit">Save</x-hw::button>');

    $view->assertSee('type="submit"', false);
});

it('emits the data-slot/variant/size attributes on every render', function () {
    $view = $this->blade('<x-hw::button variant="destructive" size="lg">Delete</x-hw::button>');

    $view->assertSee('data-slot="button"', false)
        ->assertSee('data-variant="destructive"', false)
        ->assertSee('data-size="lg"', false);
});

// --- Semantic styling contract ---

it('does not emit package Tailwind classes inline', function () {
    $view = $this->blade('<x-hw::button>Save</x-hw::button>');

    $view->assertDontSee('bg-primary', false)
        ->assertDontSee('inline-flex', false)
        ->assertDontSee('focus-visible:ring', false);
});

// --- Pass-through ---

it('passes through a user class without adding package classes', function () {
    $view = $this->blade('<x-hw::button class="w-full">Save</x-hw::button>');

    $view->assertSee('class="w-full"', false)
        ->assertDontSee('bg-primary', false);
});

it('passes through arbitrary HTML attributes', function () {
    $view = $this->blade('<x-hw::button id="save" name="action" disabled aria-label="Save form" data-test="primary">Save</x-hw::button>');

    $view->assertSee('id="save"', false)
        ->assertSee('name="action"', false)
        ->assertSee('disabled', false)
        ->assertSee('aria-label="Save form"', false)
        ->assertSee('data-test="primary"', false);
});

// --- `as` prop (render as a different tag) ---

it('renders as <a> when as="a" is passed and omits the type attribute', function () {
    $view = $this->blade('<x-hw::button as="a" href="/dashboard">Dashboard</x-hw::button>');

    $view->assertSee('<a', false)
        ->assertSee('href="/dashboard"', false)
        ->assertSee('</a>', false)
        ->assertDontSee('<button', false)
        ->assertDontSee('type="', false);
});

it('keeps the data-slot/variant/size attributes on the <a> render', function () {
    $view = $this->blade('<x-hw::button as="a" variant="link" href="/x">Link</x-hw::button>');

    $view->assertSee('data-slot="button"', false)
        ->assertSee('data-variant="link"', false)
        ->assertSee('data-size="default"', false);
});

it('removes navigation and frame metadata from disabled anchor buttons', function () {
    $view = $this->blade('<x-hw::button as="a" href="/tasks" frame="content" disabled>Tasks</x-hw::button>');

    $view->assertSee('aria-disabled="true"', false)
        ->assertSee('tabindex="-1"', false)
        ->assertDontSee('href=', false)
        ->assertDontSee('data-turbo-frame', false)
        ->assertDontSee(' disabled', false);
});

it('treats a null disabled binding as enabled', function () {
    $view = $this->blade('<x-hw::button as="a" href="/tasks" frame="content" :disabled="$disabled">Tasks</x-hw::button>', ['disabled' => null]);

    $view->assertSee('href="/tasks"', false)
        ->assertSee('data-turbo-frame="content"', false)
        ->assertDontSee('aria-disabled="true"', false);
});

it('rejects unsupported native button types', function () {
    $this->blade('<x-hw::button type="invalid">Save</x-hw::button>');
})->throws(ViewException::class, 'Unsupported button type');

it('renders frame as a Turbo Frame target', function () {
    $view = $this->blade('<x-hw::button as="a" href="/tasks/create" frame="modal">New task</x-hw::button>');

    $view->assertSee('data-turbo-frame="modal"', false)
        ->assertDontSee(' frame="modal"', false);
});

it('emits overlay hints for a framed anchor and drops them when disabled', function () {
    $this->blade('<x-hw::button as="a" href="/edit" frame="sheet" overlay="sheet" overlay-side="left" overlay-size="28rem">Open</x-hw::button>')
        ->assertSee('data-overlay-family="sheet"', false)
        ->assertSee('data-overlay-side="left"', false)
        ->assertSee('data-overlay-size="28rem"', false);

    $this->blade('<x-hw::button as="a" href="/edit" frame="sheet" overlay="sheet" overlay-side="left" disabled>Open</x-hw::button>')
        ->assertDontSee('data-overlay-family', false)
        ->assertDontSee('data-overlay-side', false);

    $this->blade('<x-hw::button as="a" href="/edit" data-turbo-frame="sheet" overlay="sheet" overlay-size="28rem">Open</x-hw::button>')
        ->assertSee('data-overlay-family="sheet"', false)
        ->assertSee('data-overlay-size="28rem"', false);
});

it('rejects overlay hints without an active framed anchor or a compatible family', function (string $props) {
    $this->blade("<x-hw::button {$props}>Open</x-hw::button>");
})->with([
    'no family for a custom host' => 'as="a" href="/edit" frame="cart-panel" overlay-size="lg"',
    'inferred modal has no side' => 'as="a" href="/edit" frame="modal" overlay-side="left"',
    'inferred family on a button' => 'frame="sheet" overlay-size="28rem"',
    'modal has no side' => 'as="a" href="/edit" frame="modal" overlay="modal" overlay-side="left"',
    'not a frame link' => 'as="a" href="/edit" overlay="sheet" overlay-side="left"',
    'not an anchor' => 'frame="sheet" overlay="sheet" overlay-size="28rem"',
    'suppressed frame' => 'as="a" href="/edit" frame="sheet" :data-turbo-frame="false" overlay="sheet" overlay-size="28rem"',
    'no URL' => 'as="a" frame="sheet" overlay="sheet" overlay-size="28rem"',
])->throws(ViewException::class);

it('infers the overlay family from a canonical host frame', function (string $frame) {
    $this->blade('<x-hw::button as="a" href="/edit" frame="'.$frame.'" overlay-size="lg">Open</x-hw::button>')
        ->assertSee('data-overlay-family="'.$frame.'"', false)
        ->assertSee('data-overlay-size="lg"', false);
})->with(['modal', 'sheet', 'drawer']);

it('needs an explicit family only for a custom host frame', function () {
    $this->blade('<x-hw::button as="a" href="/cart" frame="cart-panel" overlay="drawer" overlay-side="bottom">Cart</x-hw::button>')
        ->assertSee('data-overlay-family="drawer"', false)
        ->assertSee('data-overlay-side="down"', false);

    $this->blade('<x-hw::button as="a" href="/edit" frame="modal">Open</x-hw::button>')
        ->assertDontSee('data-overlay-family', false);
});

// --- Overlay return ---

it('names the parent region that receives the overlay result', function () {
    $this->blade('<x-hw::button as="a" href="/customers/create" frame="modal" overlay-return="customer">New customer</x-hw::button>')
        ->assertSee('data-overlay-return-to="customer"', false)
        ->assertDontSee('overlay-return="customer"', false);

    $this->blade('<x-hw::button as="a" href="/customers/create" frame="modal" overlay-return="customer" disabled>New customer</x-hw::button>')
        ->assertDontSee('data-overlay-return-to', false);
});

it('rejects an overlay return without a framed anchor or a valid region name', function (string $props) {
    $this->blade("<x-hw::button {$props}>New customer</x-hw::button>");
})->with([
    'not a frame link' => 'as="a" href="/customers/create" overlay-return="customer"',
    'not an anchor' => 'frame="modal" overlay-return="customer"',
    'blank name' => 'as="a" href="/customers/create" frame="modal" overlay-return=" "',
    'whitespace in name' => 'as="a" href="/customers/create" frame="modal" overlay-return="new customer"',
])->throws(ViewException::class);

it('lets an explicit data-turbo-frame attribute override the frame prop', function () {
    $view = $this->blade('<x-hw::button as="a" href="/tasks/create" frame="modal" data-turbo-frame="drawer">New task</x-hw::button>');

    $view->assertSee('data-turbo-frame="drawer"', false)
        ->assertDontSee('data-turbo-frame="modal"', false)
        ->assertDontSee(' frame="modal"', false);
});

it('normalizes optional and model-backed frame targets', function () {
    $model = new ButtonFrameRecord;
    $model->id = 7;

    $modelView = $this->blade('<x-hw::button :frame="$model">Open</x-hw::button>', ['model' => $model]);
    $blankView = $this->blade('<x-hw::button frame="   ">Open</x-hw::button>');
    $falseView = $this->blade('<x-hw::button :frame="false">Open</x-hw::button>');

    $modelView->assertSee('data-turbo-frame="button_frame_record_7"', false);
    $blankView->assertDontSee('data-turbo-frame', false);
    $falseView->assertDontSee('data-turbo-frame', false);
});

it('lets an explicit false data-turbo-frame suppress the frame prop', function () {
    $view = $this->blade('<x-hw::button frame="modal" :data-turbo-frame="false">Open</x-hw::button>');

    $view->assertDontSee('data-turbo-frame', false);
});

// --- Declarative controller integrations ---

it('renders a hotkey controller and action', function () {
    $view = $this->blade('<x-hw::button hotkey="ctrl+s">Save</x-hw::button>');

    $view->assertSee('data-controller="hotkey"', false)
        ->assertSee('data-action="keydown.ctrl+s@window->hotkey#click"', false)
        ->assertDontSee(' hotkey="ctrl+s"', false);
});

it('normalizes cmd hotkey aliases and supports multiple shortcuts', function () {
    $view = $this->blade('<x-hw::button hotkey="cmd+s ctrl+s">Save</x-hw::button>');

    $view->assertSee('data-action="keydown.meta+s@window->hotkey#click keydown.ctrl+s@window->hotkey#click"', false)
        ->assertDontSee('keydown.cmd+s', false);
});

it('merges hotkey actions with raw and fluent stimulus attributes', function () {
    $view = $this->blade('<x-hw::button hotkey="cmd+s" data-controller="analytics" data-action="click->analytics#track" :stimulus="stimulus()->controller(\'hotkey\')->action(\'hotkey\', \'click\', \'keydown.meta+s@window\')">Save</x-hw::button>');

    $html = (string) $view;
    expect($html)->toContain('data-controller="hotkey analytics"')
        ->and($html)->toContain('data-action="keydown.meta+s@window->hotkey#click click->analytics#track"')
        ->and(substr_count($html, 'keydown.meta+s@window->hotkey#click'))->toBe(1);
});

it('renders escaped tooltip content from props through the shared template', function () {
    $view = $this->blade('<x-hw::button tooltip="Save changes" tooltip-side="bottom" tooltip-align="end" tooltip-motion="none" tooltip-enabled-when="[data-ready=true]">Save</x-hw::button>');

    $view->assertSee('data-controller="tooltip"', false)
        ->assertSee('data-tooltip-target="template"', false)
        ->assertSee('data-tooltip-surface', false)
        ->assertSee('data-slot="tooltip-arrow"', false)
        ->assertSee('Save changes')
        ->assertDontSee('data-tooltip-content-value', false)
        ->assertSee('data-tooltip-side-value="bottom"', false)
        ->assertSee('data-tooltip-align-value="end"', false)
        ->assertSee('data-tooltip-motion-value="none"', false)
        ->assertSee('data-tooltip-enabled-when-value="[data-ready=true]"', false)
        ->assertDontSee(' tooltip="Save changes"', false)
        ->assertDontSee(' tooltip-side="bottom"', false)
        ->assertDontSee(' tooltip-align="end"', false)
        ->assertDontSee(' tooltip-motion="none"', false)
        ->assertDontSee(' tooltip-enabled-when="[data-ready=true]"', false);
});

it('escapes tooltip prop content instead of interpreting HTML', function () {
    $view = $this->blade('<x-hw::button :tooltip="$tooltip">Save</x-hw::button>', [
        'tooltip' => '<strong>Unsafe</strong>',
    ]);

    $view->assertSee('&lt;strong&gt;Unsafe&lt;/strong&gt;', false)
        ->assertDontSee('<strong>Unsafe</strong>', false);
});

it('lets tooltip props own trigger configuration when tooltip is active', function () {
    $view = $this->blade('<x-hw::button tooltip="Save changes" tooltip-side="bottom" tooltip-align="end" data-tooltip-content-value="Override" data-tooltip-side-value="right" data-tooltip-align-value="start">Save</x-hw::button>');

    $view->assertSee('Save changes')
        ->assertSee('data-tooltip-side-value="bottom"', false)
        ->assertSee('data-tooltip-align-value="end"', false)
        ->assertDontSee('data-tooltip-content-value', false)
        ->assertDontSee('data-tooltip-side-value="right"', false)
        ->assertDontSee('data-tooltip-align-value="start"', false);
});

it('renders a manual tooltip that closes on its own from props', function () {
    $view = $this->blade('<x-hw::button tooltip="Copied" tooltip-manual tooltip-auto-close-after="2000" data-action="copy-to-clipboard:copied->tooltip#show">Copy</x-hw::button>');

    $view->assertSee('data-tooltip-manual-value="true"', false)
        ->assertSee('data-tooltip-auto-close-after-value="2000"', false)
        ->assertSee('data-action="copy-to-clipboard:copied->tooltip#show"', false)
        ->assertDontSee(' tooltip-manual', false)
        ->assertDontSee(' tooltip-auto-close-after=', false);
});

it('ignores manual tooltip props without a tooltip', function () {
    $view = $this->blade('<x-hw::button tooltip-manual tooltip-auto-close-after="2000">Copy</x-hw::button>');

    $view->assertDontSee('data-tooltip-', false)
        ->assertDontSee('tooltip-manual', false)
        ->assertDontSee('tooltip-auto-close-after', false);
});

it('accepts a tooltip confirmation in its content next to the tooltip prop', function () {
    $view = $this->blade('<x-hw::button tooltip="Copy order number" data-action="copy-to-clipboard:copied->tooltip#confirm">Copy<x-hw::tooltip confirmation>Copied</x-hw::tooltip></x-hw::button>');

    $view->assertSee('data-controller="tooltip"', false)
        ->assertSee('data-tooltip-target="template"', false)
        ->assertSee('data-tooltip-target="confirmation"', false)
        ->assertSee('data-action="copy-to-clipboard:copied->tooltip#confirm"', false);
});

it('merges hotkey and tooltip controllers together', function () {
    $view = $this->blade('<x-hw::button hotkey="ctrl+s" tooltip="Save changes">Save</x-hw::button>');

    $view->assertSee('data-controller="hotkey tooltip"', false)
        ->assertSee('data-action="keydown.ctrl+s@window->hotkey#click"', false)
        ->assertSee('data-tooltip-target="template"', false)
        ->assertSee('Save changes');
});

it('uses semantic variant attributes regardless of the rendered tag', function () {
    $view = $this->blade('<x-hw::button as="a" variant="destructive" href="/x">Delete</x-hw::button>');

    $view->assertSee('data-variant="destructive"', false)
        ->assertDontSee('bg-destructive', false);
});

// --- `stimulus` prop (Hotwire-stack integration) ---

it('renders inline stimulus attributes when :stimulus is passed', function () {
    $view = $this->blade('<x-hw::button as="a" href="/x" :stimulus="stimulus()->controller(\'hotkey\')->action(\'hotkey\', \'click\', \'keydown.n@window\')">New Task</x-hw::button>');

    $view->assertSee('<a', false)
        ->assertSee('data-controller="hotkey"', false)
        ->assertSee('data-action=', false);
});

it('merges raw stimulus attributes with the stimulus prop', function () {
    $view = $this->blade('<x-hw::button data-controller="analytics" data-action="click->analytics#track" :stimulus="stimulus()->controller(\'hotkey\')->action(\'hotkey\', \'click\', \'keydown.n@window\')">New Task</x-hw::button>');

    $view->assertSee('data-controller="analytics hotkey"', false)
        ->assertSee('data-action="click->analytics#track keydown.n@window->hotkey#click"', false);
});

it('omits stimulus attributes when no :stimulus prop is passed', function () {
    $view = $this->blade('<x-hw::button>Save</x-hw::button>');

    $view->assertDontSee('data-controller', false)
        ->assertDontSee('data-action', false);
});

// --- Catalog ---

it('registers optional button controllers in the catalog', function () {
    $button = HotwireRegistry::make()->component('button');

    expect($button->controllers)->toBe(['hotkey', 'tooltip']);
});
