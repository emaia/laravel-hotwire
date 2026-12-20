<?php

use Illuminate\View\ViewException;

function commandButton(string $blade): DOMElement
{
    return (new DOMXPath(dom((string) test()->blade($blade))))->query('//button')->item(0);
}

it('renders the command a button sends', function (string $command, string $sent, ?string $expanded) {
    $button = commandButton("<x-hw::button command=\"{$command}\" command-for=\"filters\">Filters</x-hw::button>");

    expect($button->getAttribute('type'))->toBe('button')
        ->and($button->getAttribute('commandfor'))->toBe('filters')
        ->and($button->getAttribute('command'))->toBe($sent)
        ->and($button->getAttribute('aria-controls'))->toBe('filters')
        ->and($button->hasAttribute('aria-expanded') ? $button->getAttribute('aria-expanded') : null)->toBe($expanded)
        ->and($button->hasAttribute('data-command-exclusive'))->toBeFalse()
        ->and($button->hasAttribute('command-for'))->toBeFalse();
})->with([
    'open' => ['open', '--open', 'false'],
    'toggle' => ['toggle', '--toggle', 'false'],
    'close' => ['close', '--close', null],
    'an application command' => ['--refresh', '--refresh', null],
]);

it('marks an exclusive opener', function (string $command) {
    expect(commandButton("<x-hw::button command=\"{$command}\" command-for=\"contact\" command-exclusive>WhatsApp</x-hw::button>")->hasAttribute('data-command-exclusive'))->toBeTrue();
})->with(['open', 'toggle']);

it('passes raw commandfor and command attributes through as on a plain button', function (string $command) {
    $button = commandButton("<x-hw::button commandfor=\"dialog\" command=\"{$command}\" aria-expanded=\"true\">Panel</x-hw::button>");

    expect($button->getAttribute('commandfor'))->toBe('dialog')
        ->and($button->getAttribute('command'))->toBe($command)
        ->and($button->getAttribute('aria-expanded'))->toBe('true')
        ->and($button->hasAttribute('aria-controls'))->toBeFalse();
})->with(['show-modal', 'close', '--toggle']);

it('lets the props win over raw command attributes', function () {
    $button = commandButton('<x-hw::button command="open" command-for="filters" commandfor="other" aria-controls="other" data-command-exclusive>Filters</x-hw::button>');

    expect($button->getAttribute('commandfor'))->toBe('filters')
        ->and($button->getAttribute('command'))->toBe('--open')
        ->and($button->getAttribute('aria-controls'))->toBe('filters')
        ->and($button->hasAttribute('data-command-exclusive'))->toBeFalse();
});

it('rejects command props that cannot run', function (string $blade, string $message) {
    expect(fn () => (string) $this->blade($blade))->toThrow(ViewException::class, $message);
})->with([
    'a command without a target' => ['<x-hw::button command="open">Go</x-hw::button>', '[command] and [command-for] go together'],
    'a target without a command' => ['<x-hw::button command-for="a">Go</x-hw::button>', '[command] and [command-for] go together'],
    'an empty target' => ['<x-hw::button command="open" command-for=" ">Go</x-hw::button>', '[command] and [command-for] go together'],
    'an unknown command' => ['<x-hw::button command="show" command-for="a">Go</x-hw::button>', 'must be open, close, toggle'],
    'a link' => ['<x-hw::button as="a" href="/" command="open" command-for="a">Go</x-hw::button>', 'requires a <button type="button">'],
    'a submit button' => ['<x-hw::button type="submit" command="open" command-for="a">Go</x-hw::button>', 'requires a <button type="button">'],
    'exclusive with a raw target' => ['<x-hw::button command="open" commandfor="a" command-exclusive>Go</x-hw::button>', '[command] and [command-for] go together'],
    'exclusive alone' => ['<x-hw::button command-exclusive>Go</x-hw::button>', '[command-exclusive] requires [command] and [command-for]'],
    'exclusive closing' => ['<x-hw::button command="close" command-for="a" command-exclusive>Go</x-hw::button>', '[command-exclusive] requires [command] open or toggle'],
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
