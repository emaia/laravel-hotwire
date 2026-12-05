<?php

use Emaia\LaravelHotwire\Components\CopyButton;
use Emaia\LaravelHotwire\Registry\HotwireRegistry;

it('renders an icon button that shows its label on hover and confirms the copy in place', function () {
    $xpath = new DOMXPath(dom((string) $this->blade(
        '<hw:copy-button :value="$value" label="Copiar número da OS" />',
        ['value' => 'OS-20261204-186-00132 "A" & B'],
    )));
    $root = $xpath->query('//*[@data-slot="copy-button"]')->item(0);
    $button = $xpath->query('//*[@data-slot="copy-button"]/button')->item(0);

    expect($root->getAttribute('data-controller'))->toBe('copy-to-clipboard')
        ->and($root->getAttribute('data-copy-to-clipboard-text-value'))->toBe('OS-20261204-186-00132 "A" & B')
        ->and($root->getAttribute('data-copy-to-clipboard-success-message-value'))->toBe('Copied')
        ->and($root->getAttribute('data-copy-to-clipboard-success-duration-value'))->toBe('2000')
        ->and($button->getAttribute('data-slot'))->toBe('button')
        ->and($button->getAttribute('data-variant'))->toBe('ghost')
        ->and($button->getAttribute('data-size'))->toBe('icon')
        ->and($button->getAttribute('aria-label'))->toBe('Copiar número da OS')
        ->and($button->getAttribute('data-controller'))->toBe('tooltip')
        ->and($button->getAttribute('data-copy-to-clipboard-target'))->toBe('button')
        ->and($button->getAttribute('data-action'))->toBe('copy-to-clipboard#copy copy-to-clipboard:copied->tooltip#confirm')
        ->and($button->getAttribute('data-tooltip-confirm-duration-value'))->toBe('2000')
        ->and($button->hasAttribute('data-tooltip-manual-value'))->toBeFalse()
        ->and($xpath->query('//button//*[@data-slot="copy-button-icon" and @aria-hidden="true" and @data-copy-to-clipboard-target="feedback"]/*[local-name()="svg"]')->count())->toBe(1)
        ->and($xpath->query('//button//template[@data-copy-to-clipboard-target="success"]')->count())->toBe(1)
        ->and(trim($xpath->query('//template[@data-tooltip-target="template"]')->item(0)->textContent))->toBe('Copiar número da OS')
        ->and(trim($xpath->query('//template[@data-tooltip-target="confirmation"]')->item(0)->textContent))->toBe('Copied')
        ->and($xpath->query('//*[@data-slot="copy-button-status" and @role="status" and @data-copy-to-clipboard-target="status"]')->count())->toBe(1);
});

it('keeps the visible text as the name of a text button and confirms without a hover label', function () {
    $xpath = new DOMXPath(dom((string) $this->blade(
        '<hw:copy-button value="OS-1" variant="outline">Copiar número</hw:copy-button>',
    )));
    $button = $xpath->query('//*[@data-slot="copy-button"]/button')->item(0);

    expect($button->hasAttribute('aria-label'))->toBeFalse()
        ->and($button->getAttribute('data-variant'))->toBe('outline')
        ->and($button->getAttribute('data-size'))->toBe('default')
        ->and($button->textContent)->toContain('Copiar número')
        ->and($button->getAttribute('data-tooltip-manual-value'))->toBe('true')
        ->and($button->getAttribute('data-tooltip-auto-close-after-value'))->toBe('2000')
        ->and($button->getAttribute('data-action'))->toBe('copy-to-clipboard#copy copy-to-clipboard:copied->tooltip#show')
        ->and(trim($xpath->query('//template[@data-tooltip-target="template"]')->item(0)->textContent))->toBe('Copied')
        ->and($xpath->query('//template[@data-tooltip-target="confirmation"]')->count())->toBe(0);
});

it('copies the text of another element and accepts labels, duration and tooltip placement', function () {
    $xpath = new DOMXPath(dom((string) $this->blade(
        '<hw:copy-button from="#os-number" label="Copiar" :labels="[\'copied\' => \'Copiado!\']" duration="3000" tooltip-side="right" tooltip-align="start" size="icon-sm" />',
    )));
    $root = $xpath->query('//*[@data-slot="copy-button"]')->item(0);
    $button = $xpath->query('//*[@data-slot="copy-button"]/button')->item(0);

    expect($root->getAttribute('data-copy-to-clipboard-from-value'))->toBe('#os-number')
        ->and($root->hasAttribute('data-copy-to-clipboard-text-value'))->toBeFalse()
        ->and($root->getAttribute('data-copy-to-clipboard-success-message-value'))->toBe('Copiado!')
        ->and($root->getAttribute('data-copy-to-clipboard-success-duration-value'))->toBe('3000')
        ->and($button->getAttribute('data-size'))->toBe('icon-sm')
        ->and($button->getAttribute('data-tooltip-confirm-duration-value'))->toBe('3000')
        ->and($button->getAttribute('data-tooltip-side-value'))->toBe('right')
        ->and($button->getAttribute('data-tooltip-align-value'))->toBe('start')
        ->and(trim($xpath->query('//template[@data-tooltip-target="confirmation"]')->item(0)->textContent))->toBe('Copiado!');
});

it('passes regular attributes to the wrapper and keeps its copy configuration', function () {
    $xpath = new DOMXPath(dom((string) $this->blade(
        '<hw:copy-button value="OS-1" label="Copiar" id="copy-os" class="ms-2" data-controller="analytics" data-copy-to-clipboard-text-value="other" data-slot="other" />',
    )));
    $root = $xpath->query('//*[@id="copy-os"]')->item(0);

    expect($root->getAttribute('data-slot'))->toBe('copy-button')
        ->and($root->getAttribute('class'))->toBe('ms-2')
        ->and($root->getAttribute('data-controller'))->toBe('copy-to-clipboard analytics')
        ->and($root->getAttribute('data-copy-to-clipboard-text-value'))->toBe('OS-1');
});

it('rejects copy buttons without exactly one source or with an invalid duration', function (array $props, string $message) {
    expect(fn () => new CopyButton(...$props))->toThrow(InvalidArgumentException::class, $message);
})->with([
    'no source' => [[], 'value'],
    'two sources' => [['value' => 'OS-1', 'from' => '#os'], 'value'],
    'blank selector' => [['from' => '  '], 'from'],
    'non-positive duration' => [['value' => 'OS-1', 'duration' => 0], 'duration'],
    'non-text label' => [['value' => 'OS-1', 'labels' => ['copied' => ['Copiado']]], 'labels.copied'],
]);

it('registers the copy button with its controllers and documentation', function () {
    $entry = HotwireRegistry::make()->component('copy-button');

    expect($entry?->class)->toBe(CopyButton::class)
        ->and($entry?->controllers)->toBe(['copy-to-clipboard', 'tooltip'])
        ->and($entry?->docs)->toBe('docs/components/copy-button.md');
});
