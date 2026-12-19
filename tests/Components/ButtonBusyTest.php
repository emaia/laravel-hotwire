<?php

use Illuminate\View\ViewException;

function busyButton(string $blade): DOMElement
{
    $html = (string) test()->blade($blade);

    return (new DOMXPath(dom($html)))->query('//button')->item(0);
}

it('renders the busy anatomy around the content with a decorative spinner', function () {
    $button = busyButton('<x-hw::button type="submit" busy><svg data-icon="inline-start"></svg> Save</x-hw::button>');
    $xpath = new DOMXPath($button->ownerDocument);
    $content = $xpath->query('./*[@data-slot="button-content"]', $button)->item(0);
    $spinner = $xpath->query('./*[@data-button-spinner]', $button)->item(0);

    expect($button->getAttribute('data-busy-layout'))->toBe('auto')
        ->and($button->hasAttribute('data-busy-delay'))->toBeFalse()
        ->and(trim($content->textContent))->toBe('Save')
        ->and($xpath->query('./*[@data-icon="inline-start"]', $content)->length)->toBe(1)
        ->and($spinner->getAttribute('data-slot'))->toBe('spinner')
        ->and($spinner->getAttribute('role'))->toBe('presentation')
        ->and($spinner->getAttribute('aria-hidden'))->toBe('true')
        ->and($spinner->getAttribute('aria-label'))->toBe('')
        ->and($spinner->hasAttribute('data-icon'))->toBeFalse();
});

it('renders the overlay layout and a submitter outside its form', function () {
    $button = busyButton('<x-hw::button type="submit" form="settings" busy="overlay">Save</x-hw::button>');

    expect($button->getAttribute('data-busy-layout'))->toBe('overlay')
        ->and($button->getAttribute('form'))->toBe('settings');
});

it('renders the busy delay from the prop or the configuration', function () {
    config()->set('hotwire.button.busy_delay', 120);

    expect(busyButton('<x-hw::button type="submit" busy>Save</x-hw::button>')->getAttribute('data-busy-delay'))->toBe('120')
        ->and(busyButton('<x-hw::button type="submit" busy :busy-delay="300">Save</x-hw::button>')->getAttribute('data-busy-delay'))->toBe('300')
        ->and(busyButton('<x-hw::button type="submit" busy :busy-delay="0">Save</x-hw::button>')->hasAttribute('data-busy-delay'))->toBeFalse()
        ->and(busyButton('<x-hw::button type="submit">Save</x-hw::button>')->hasAttribute('data-busy-delay'))->toBeFalse();
});

it('keeps the markup unchanged without busy', function () {
    $html = (string) $this->blade('<x-hw::button type="submit">Save</x-hw::button>');

    expect($html)->not->toContain('data-busy')
        ->not->toContain('button-content')
        ->not->toContain('data-slot="spinner"');
});

it('protects the busy attributes from raw overrides', function () {
    $button = busyButton('<x-hw::button type="submit" busy data-busy="" data-busy-layout="overlay" data-busy-delay="9">Save</x-hw::button>');

    expect($button->hasAttribute('data-busy'))->toBeFalse()
        ->and($button->getAttribute('data-busy-layout'))->toBe('auto')
        ->and($button->hasAttribute('data-busy-delay'))->toBeFalse();
});

it('keeps a custom slot name with the busy anatomy', function () {
    $button = busyButton('<x-hw::button type="submit" slot-name="modal-close" busy>Close</x-hw::button>');

    expect($button->getAttribute('data-slot'))->toBe('modal-close')
        ->and($button->getAttribute('data-busy-layout'))->toBe('auto');
});

it('renders the tooltip outside the busy content', function () {
    $button = busyButton('<x-hw::button type="submit" busy tooltip="Saves the draft">Save</x-hw::button>');
    $xpath = new DOMXPath($button->ownerDocument);

    expect(trim($xpath->query('./*[@data-slot="button-content"]', $button)->item(0)->textContent))->toBe('Save');
});

it('rejects busy combinations that cannot show it', function (string $blade, string $message) {
    expect(fn () => (string) $this->blade($blade))->toThrow(ViewException::class, $message);
})->with([
    'a link' => ['<x-hw::button as="a" href="/" busy>Go</x-hw::button>', 'requires a <button type="submit">'],
    'a plain button' => ['<x-hw::button busy>Go</x-hw::button>', 'requires a <button type="submit">'],
    'an unknown layout' => ['<x-hw::button type="submit" busy="frame">Go</x-hw::button>', 'must be true or "overlay"'],
    'a negative delay' => ['<x-hw::button type="submit" busy :busy-delay="-1">Go</x-hw::button>', 'zero or a positive'],
    'submits-with text' => ['<x-hw::button type="submit" busy data-turbo-submits-with="Saving">Go</x-hw::button>', 'data-turbo-submits-with'],
]);

it('shows a Spinner only while the busy state it names is active', function (string $value) {
    $html = (string) $this->blade('<x-hw::spinner busy-when="'.strtoupper($value).'" />');

    expect($html)->toContain('data-busy-when="'.$value.'"')
        ->toContain('role="status"');
})->with(['form', 'frame', 'visit', 'self']);

it('keeps the Spinner always visible without busy-when and rejects unknown states', function () {
    expect((string) $this->blade('<x-hw::spinner />'))->not->toContain('data-busy-when')
        ->and(fn () => (string) $this->blade('<x-hw::spinner busy-when="submitter" />'))
        ->toThrow(ViewException::class, 'form, frame, visit or self');
});
