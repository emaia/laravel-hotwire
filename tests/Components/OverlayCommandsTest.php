<?php

use Illuminate\View\ViewException;

function commandButton(string $blade): DOMElement
{
    return (new DOMXPath(dom((string) test()->blade($blade))))->query('//button')->item(0);
}

it('renders the overlay command a button sends', function (string $prop, string $command, ?string $expanded) {
    $button = commandButton("<x-hw::button {$prop}=\"filters\">Filters</x-hw::button>");

    expect($button->getAttribute('type'))->toBe('button')
        ->and($button->getAttribute('commandfor'))->toBe('filters')
        ->and($button->getAttribute('command'))->toBe($command)
        ->and($button->getAttribute('aria-controls'))->toBe('filters')
        ->and($button->hasAttribute('aria-expanded') ? $button->getAttribute('aria-expanded') : null)->toBe($expanded)
        ->and($button->hasAttribute('data-command-exclusive'))->toBeFalse();
})->with([
    'opens' => ['opens', '--open', 'false'],
    'toggles' => ['toggles', '--toggle', 'false'],
    'closes' => ['closes', '--close', null],
]);

it('marks an exclusive opener', function () {
    expect(commandButton('<x-hw::button opens="contact" exclusive>WhatsApp</x-hw::button>')->hasAttribute('data-command-exclusive'))->toBeTrue();
});

it('passes raw command attributes through without the props', function () {
    $button = commandButton('<x-hw::button commandfor="panel" command="--toggle" aria-expanded="true">Panel</x-hw::button>');

    expect($button->getAttribute('commandfor'))->toBe('panel')
        ->and($button->getAttribute('command'))->toBe('--toggle')
        ->and($button->getAttribute('aria-expanded'))->toBe('true')
        ->and($button->hasAttribute('aria-controls'))->toBeFalse();
});

it('lets the props win over raw command attributes', function () {
    $button = commandButton('<x-hw::button opens="filters" commandfor="other" command="--close" data-command-exclusive>Filters</x-hw::button>');

    expect($button->getAttribute('commandfor'))->toBe('filters')
        ->and($button->getAttribute('command'))->toBe('--open')
        ->and($button->hasAttribute('data-command-exclusive'))->toBeFalse();
});

it('rejects command props that cannot run', function (string $blade, string $message) {
    expect(fn () => (string) $this->blade($blade))->toThrow(ViewException::class, $message);
})->with([
    'two commands' => ['<x-hw::button opens="a" closes="b">Go</x-hw::button>', 'only one of [opens], [closes] or [toggles]'],
    'an empty id' => ['<x-hw::button opens="">Go</x-hw::button>', 'needs the id'],
    'a link' => ['<x-hw::button as="a" href="/" opens="a">Go</x-hw::button>', 'requires a <button type="button">'],
    'a submit button' => ['<x-hw::button type="submit" opens="a">Go</x-hw::button>', 'requires a <button type="button">'],
    'exclusive alone' => ['<x-hw::button exclusive>Go</x-hw::button>', '[exclusive] requires [opens]'],
    'exclusive closing' => ['<x-hw::button closes="a" exclusive>Go</x-hw::button>', '[exclusive] requires [opens]'],
]);

it('renders close-when on the overlays that support it', function (string $component, string $controller) {
    $html = (string) $this->blade("<x-hw::{$component} id=\"menu\" close-when=\" (min-width: 64rem) \"><x-hw::{$component}.content>Menu</x-hw::{$component}.content></x-hw::{$component}>");
    $root = (new DOMXPath(dom($html)))->query('//*[@id="menu"]')->item(0);

    expect($root->getAttribute("data-{$controller}-close-when-value"))->toBe('(min-width: 64rem)');
})->with([
    'modal' => ['modal', 'modal'],
    'sheet' => ['sheet', 'sheet'],
    'drawer' => ['drawer', 'drawer'],
]);

it('omits close-when when it is not set', function () {
    expect((string) $this->blade('<x-hw::sheet id="menu"><x-hw::sheet.content>Menu</x-hw::sheet.content></x-hw::sheet>'))
        ->not->toContain('close-when');
});
