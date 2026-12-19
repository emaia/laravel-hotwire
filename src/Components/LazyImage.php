<?php

namespace Emaia\LaravelHotwire\Components;

use Emaia\LaravelHotwire\Support\DefaultText;
use Illuminate\Contracts\Support\Htmlable;
use Illuminate\Contracts\View\View;
use Illuminate\View\ComponentAttributeBag;
use InvalidArgumentException;

class LazyImage extends BaseComponent
{
    public const array SLOTS = [
        'root' => ['name' => 'lazy-image', 'kind' => 'structural'],
        'image' => ['name' => 'lazy-image-image', 'kind' => 'structural'],
        'loading' => ['name' => 'lazy-image-loading', 'kind' => 'visual'],
        'unavailable' => ['name' => 'lazy-image-unavailable', 'kind' => 'visual'],
        'announcement' => ['name' => 'lazy-image-announcement', 'kind' => 'structural'],
    ];

    public ComponentAttributeBag $imageAttributes;

    /**
     * Describe an image whose URL may become available after the page renders.
     *
     * @param  array<string, scalar|null>  $imageAttributes
     * @param  array<string, mixed>  $labels  String overrides for `loading` and `unavailable`.
     *
     * @throws InvalidArgumentException If a source, dimension, fit, retry limit or label is invalid.
     */
    public function __construct(
        public string $src,
        public string $alt,
        public ?int $width = null,
        public ?int $height = null,
        public string $fit = 'contain',
        public bool $ready = false,
        public int $interval = 3000,
        public int $maxAttempts = 20,
        public int $timeout = 60000,
        array $imageAttributes = [],
        public array $labels = [],
        public ?Htmlable $stimulus = null,
    ) {
        $this->src = trim($src);
        $url = parse_url($this->src);
        if ($this->src === '' || preg_match('/[\x00-\x1f\x7f]/', $this->src) || $url === false
            || (isset($url['scheme']) && (! in_array(strtolower($url['scheme']), ['http', 'https'], true) || ! isset($url['host'])))) {
            throw new InvalidArgumentException('Lazy Image `src` must be a relative or HTTP(S) image URL.');
        }

        if (($width !== null || $height !== null) && ($width < 1 || $height < 1)) {
            throw new InvalidArgumentException('Lazy Image `width` and `height` must be positive and supplied together.');
        }

        if (! in_array($fit, ['contain', 'cover'], true)) {
            throw new InvalidArgumentException('Lazy Image `fit` must be contain or cover.');
        }

        foreach (['interval' => $interval, 'max-attempts' => $maxAttempts, 'timeout' => $timeout] as $prop => $value) {
            if ($value < 1 || $value > 2_147_483_647) {
                throw new InvalidArgumentException("Lazy Image `{$prop}` must be between 1 and 2147483647.");
            }
        }

        $this->labels = ['loading' => DefaultText::get('lazy_image.loading'), 'unavailable' => DefaultText::get('lazy_image.unavailable')];
        foreach (array_intersect_key($labels, $this->labels) as $key => $label) {
            if (! is_string($label)) {
                throw new InvalidArgumentException("Lazy Image `labels.{$key}` must be a string.");
            }

            $this->labels[$key] = $label;
        }

        $this->imageAttributes = new ComponentAttributeBag($this->escapedImageAttributes($imageAttributes));
    }

    /** Render the gallery metadata before the thumbnail is requested. */
    public function render(): View
    {
        return view('hotwire::component-views.lazy-image', [
            'slotNames' => array_map(static fn (array $slot): string => $slot['name'], self::SLOTS),
        ]);
    }

    /**
     * @param  array<string, scalar|null>  $attributes
     * @return array<string, string>
     */
    private function escapedImageAttributes(array $attributes): array
    {
        $escaped = [];

        foreach ($attributes as $name => $value) {
            if ((in_array($name, ['id', 'class'], true) || preg_match('/^data-[a-z0-9_.:-]+$/D', (string) $name))
                && $name !== 'data-slot' && ! str_starts_with($name, 'data-lazy-image-') && ! str_starts_with($name, 'data-hotwire-')
                && is_scalar($value)) {
                $escaped[$name] = e(is_bool($value) ? ($value ? 'true' : 'false') : (string) $value);
            }
        }

        return $escaped;
    }
}
