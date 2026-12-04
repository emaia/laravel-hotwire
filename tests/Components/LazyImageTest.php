<?php

use Emaia\LaravelHotwire\Components\LazyImage;
use Emaia\LaravelHotwire\LaravelHotwireServiceProvider;
use Emaia\LaravelHotwire\Registry\HotwireRegistry;

it('renders a source-less image for the viewer and protects its request configuration', function () {
    $view = $this->blade(<<<'BLADE'
        <hw:lazy-image :src="$src" :alt="$alt" width="160" height="120" fit="cover"
            class="card-photo" data-controller="analytics" data-lazy-image-url-value="/wrong"
            :image-attributes="$imageAttributes" />
        BLADE, [
        'src' => '/thumbnail.png?key=a"&size=2',
        'alt' => 'Photo "one"',
        'imageAttributes' => [
            'id' => 'photo',
            'class' => 'rounded',
            'data-image-key' => 'image-1',
            'data-caption' => '<First "photo">',
            'src' => '/original.png',
            'srcset' => '/original.png',
            'onload' => 'bad()',
            'data-slot' => 'other-slot',
        ],
    ]);
    $xpath = new DOMXPath(dom((string) $view));
    $root = $xpath->query('//*[@data-slot="lazy-image"]')->item(0);
    $image = $xpath->query('//*[@data-slot="lazy-image-image"]')->item(0);

    expect($root->getAttribute('data-lazy-image-url-value'))->toBe('/thumbnail.png?key=a"&size=2')
        ->and($root->getAttribute('class'))->toBe('card-photo')
        ->and($root->getAttribute('data-controller'))->toBe('lazy-image analytics')
        ->and($root->getAttribute('data-state'))->toBe('loading')
        ->and($root->getAttribute('data-fit'))->toBe('cover')
        ->and($root->getAttribute('data-lazy-image-timeout-value'))->toBe('60000')
        ->and($image->getAttribute('alt'))->toBe('Photo "one"')
        ->and($image->getAttribute('id'))->toBe('photo')
        ->and($image->getAttribute('class'))->toBe('rounded')
        ->and($image->getAttribute('width'))->toBe('160')
        ->and($image->getAttribute('height'))->toBe('120')
        ->and($image->getAttribute('data-image-key'))->toBe('image-1')
        ->and($image->getAttribute('data-caption'))->toBe('<First "photo">')
        ->and($image->hasAttribute('src'))->toBeFalse()
        ->and($image->hasAttribute('srcset'))->toBeFalse()
        ->and($image->hasAttribute('onload'))->toBeFalse();
});

it('renders an image the server already has as ready, without waiting for the controller', function () {
    $xpath = new DOMXPath(dom((string) $this->blade('<hw:lazy-image :src="$src" alt="Thumb" width="160" height="120" ready />', ['src' => '/thumb.png?v=1&size=2'])));
    $root = $xpath->query('//*[@data-slot="lazy-image"]')->item(0);
    $image = $xpath->query('//*[@data-slot="lazy-image-image"]')->item(0);

    expect($root->getAttribute('data-state'))->toBe('ready')
        ->and($image->getAttribute('src'))->toBe('/thumb.png?v=1&size=2')
        ->and($image->getAttribute('alt'))->toBe('Thumb');
});

it('reuses a decorative spinner by default and lets named slots replace both statuses', function () {
    $view = $this->blade('<hw:lazy-image src="/thumb.png" alt="" />');
    $xpath = new DOMXPath(dom((string) $view));

    expect($xpath->query('//*[@data-slot="lazy-image-loading"]//*[@data-slot="spinner" and @aria-hidden="true"]')->count())->toBe(1)
        ->and($xpath->query('//*[@data-slot="lazy-image-announcement" and @role="status" and @aria-atomic="true"]')->count())->toBe(1);

    $this->blade(<<<'BLADE'
        <hw:lazy-image src="/thumb.png" alt="" :labels="['unavailable' => 'Sem miniatura']">
            <x-slot:loading><span>Gerando miniatura</span></x-slot:loading>
            <x-slot:unavailable><span>Volte mais tarde</span></x-slot:unavailable>
        </hw:lazy-image>
        BLADE)
        ->assertSee('Gerando miniatura')
        ->assertSee('Volte mais tarde')
        ->assertSee('Sem miniatura')
        ->assertDontSee('data-slot="spinner"', false)
        ->assertDontSee('Loading image…');
});

it('rejects invalid lazy image props before rendering', function (array $props, string $message) {
    $props += ['src' => '/thumbnail.png', 'alt' => ''];

    expect(fn () => new LazyImage(...$props))->toThrow(InvalidArgumentException::class, $message);
})->with([
    'empty URL' => [['src' => '  '], 'src'],
    'non-HTTP scheme' => [['src' => 'javascript:alert(1)'], 'src'],
    'malformed absolute URL' => [['src' => 'https://'], 'src'],
    'incomplete dimensions' => [['width' => 128], 'width'],
    'nonpositive dimensions' => [['width' => 128, 'height' => 0], 'width'],
    'unsupported fit' => [['fit' => 'fill'], 'fit'],
    'no attempts' => [['maxAttempts' => 0], 'max-attempts'],
    'negative interval' => [['interval' => -1], 'interval'],
    'unbounded browser timer' => [['timeout' => 2147483648], 'timeout'],
    'non-text label' => [['labels' => ['loading' => ['En attente']]], 'labels.loading'],
]);

it('registers lazy image with its controller and documentation', function () {
    $entry = HotwireRegistry::make()->component('lazy-image');

    expect($entry?->class)->toBe(LazyImage::class)
        ->and($entry?->controllers)->toBe(['lazy-image'])
        ->and($entry?->docs)->toBe('docs/components/lazy-image.md');
});

it('renders the default spinner with a custom component prefix', function () {
    config()->set('hotwire.prefix', 'media');
    (new LaravelHotwireServiceProvider($this->app))->bootBladeIntegration();

    $this->blade('<media:lazy-image src="/thumb.png" alt="" />')
        ->assertSee('data-controller="lazy-image"', false)
        ->assertSee('data-slot="spinner"', false);
});
