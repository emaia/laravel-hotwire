<?php

use Emaia\LaravelHotwire\Registry\HotwireRegistry;
use Illuminate\View\ViewException;

function startRoot(string $blade): DOMElement
{
    return (new DOMXPath(dom((string) test()->blade($blade))))->query('//*[@data-slot]')->item(0);
}

dataset('deferrable components', [
    'map' => ['<x-hw::map :center="[0, 0]" %s />', 'map'],
    'chart' => ['<x-hw::chart :option="[\'series\' => []]" %s />', 'chart'],
    'carousel' => ['<x-hw::carousel %s><div>One</div></x-hw::carousel>', 'carousel'],
]);

it('mounts the controller at once by default', function (string $blade, string $controller) {
    $root = startRoot(sprintf($blade, ''));

    expect($root->getAttribute('data-controller'))->toBe($controller)
        ->and($root->hasAttribute('data-start-visible-controller-value'))->toBeFalse();
})->with('deferrable components');

it('defers the controller until the component nears the screen', function (string $blade, string $controller) {
    $root = startRoot(sprintf($blade, 'start="visible"'));

    expect($root->getAttribute('data-controller'))->toBe('start-visible')
        ->and($root->getAttribute('data-start-visible-controller-value'))->toBe($controller);
})->with('deferrable components');

it('defers a subclass and keeps the app controllers', function (string $blade, string $controller) {
    $root = startRoot(sprintf($blade, 'start="visible" controller="custom-widget" data-controller="analytics" data-start-visible-controller-value="other"'));

    expect($root->getAttribute('data-controller'))->toBe('start-visible analytics')
        ->and($root->getAttribute('data-start-visible-controller-value'))->toBe('custom-widget');
})->with('deferrable components');

it('rejects an unknown or empty start and names null as the way to start now', function (string $blade, string $controller, string $start) {
    expect(fn () => (string) $this->blade(sprintf($blade, "start=\"{$start}\"")))->toThrow(ViewException::class, '`start` must be `visible` or null');
})->with('deferrable components')->with(['idle', '']);

it('lists the start-visible controller with the components that use it', function (string $blade, string $controller) {
    $registry = HotwireRegistry::make();

    expect($registry->component($controller)?->controllers)->toContain('start-visible')
        ->and($registry->controller('start-visible')?->source)->toBe('resources/js/controllers/start_visible_controller.js');
})->with('deferrable components');
