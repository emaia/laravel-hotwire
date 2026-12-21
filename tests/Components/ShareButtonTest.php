<?php

use Emaia\LaravelHotwire\Components\ShareButton;
use Emaia\LaravelHotwire\Registry\HotwireRegistry;

function shareButton(string $blade, array $data = []): DOMXPath
{
    return new DOMXPath(dom((string) test()->blade($blade, $data)));
}

it('renders an icon button that shares the link with its title and text', function () {
    $xpath = shareButton('<hw:share-button :url="$url" title="House 42" text="Look at this one" />', ['url' => 'https://example.com/houses/42?a=1&b="2"']);
    $root = $xpath->query('//*[@data-slot="share-button"]')->item(0);
    $button = $xpath->query('//*[@data-slot="share-button"]/button')->item(0);

    expect($root->getAttribute('data-controller'))->toBe('copy-to-clipboard')
        ->and($root->getAttribute('data-copy-to-clipboard-text-value'))->toBe('https://example.com/houses/42?a=1&b="2"')
        ->and($root->getAttribute('data-copy-to-clipboard-share-title-value'))->toBe('House 42')
        ->and($root->getAttribute('data-copy-to-clipboard-share-text-value'))->toBe('Look at this one')
        ->and($root->getAttribute('data-copy-to-clipboard-success-message-value'))->toBe('Link copied')
        ->and($button->getAttribute('data-action'))->toBe('copy-to-clipboard#share copy-to-clipboard:copied->tooltip#confirm')
        ->and($button->getAttribute('aria-label'))->toBe('Share')
        ->and($button->getAttribute('data-variant'))->toBe('ghost')
        ->and($button->getAttribute('data-size'))->toBe('icon')
        ->and($xpath->query('//*[@data-slot="share-button-icon"]/*[local-name()="svg"]')->count())->toBe(1)
        ->and($xpath->query('//*[@data-slot="share-button-status" and @role="status"]')->count())->toBe(1);
});

it('shares the page address when no link is given', function () {
    $root = shareButton('<hw:share-button />')->query('//*[@data-slot="share-button"]')->item(0);

    expect($root->hasAttribute('data-copy-to-clipboard-text-value'))->toBeFalse()
        ->and($root->hasAttribute('data-copy-to-clipboard-share-title-value'))->toBeFalse()
        ->and($root->hasAttribute('data-copy-to-clipboard-share-text-value'))->toBeFalse();
});

it('keeps the visible text as the name of a text button', function () {
    $button = shareButton('<hw:share-button url="/x" variant="outline">Share</hw:share-button>')->query('//button')->item(0);

    expect($button->hasAttribute('aria-label'))->toBeFalse()
        ->and($button->getAttribute('data-size'))->toBe('default')
        ->and($button->getAttribute('data-action'))->toBe('copy-to-clipboard#share copy-to-clipboard:copied->tooltip#show');
});

it('translates its default labels', function () {
    app()->setLocale('pt_BR');
    $xpath = shareButton('<hw:share-button url="/x" />');

    expect($xpath->query('//button')->item(0)->getAttribute('aria-label'))->toBe('Compartilhar')
        ->and($xpath->query('//*[@data-slot="share-button"]')->item(0)->getAttribute('data-copy-to-clipboard-success-message-value'))->toBe('Link copiado');
});

it('leaves the Copy Button as it was', function () {
    $button = shareButton('<hw:copy-button value="OS-1" />')->query('//button')->item(0);

    expect($button->getAttribute('data-action'))->toBe('copy-to-clipboard#copy copy-to-clipboard:copied->tooltip#confirm');
});

it('rejects an invalid duration or label', function (string $blade) {
    $this->blade($blade);
})->with([
    'zero duration' => ['<hw:share-button :duration="0" />'],
    'non-string label' => ['<hw:share-button :labels="[\'copied\' => 1]" />'],
])->throws(Exception::class);

it('registers the share button with its controllers and documentation', function () {
    $entry = HotwireRegistry::make()->component('share-button');

    expect($entry?->class)->toBe(ShareButton::class)
        ->and($entry?->controllers)->toBe(['copy-to-clipboard', 'tooltip'])
        ->and($entry?->docs)->toBe('docs/components/share-button.md');
});
