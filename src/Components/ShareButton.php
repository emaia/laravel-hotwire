<?php

namespace Emaia\LaravelHotwire\Components;

use Emaia\LaravelHotwire\Components\BaseComponent as Component;
use Emaia\LaravelHotwire\Support\DefaultText;
use Illuminate\Contracts\Support\Htmlable;
use Illuminate\Contracts\View\View;
use InvalidArgumentException;

class ShareButton extends Component
{
    public const array SLOTS = [
        'root' => ['name' => 'share-button', 'kind' => 'structural'],
        'icon' => ['name' => 'share-button-icon', 'kind' => 'structural'],
        'status' => ['name' => 'share-button-status', 'kind' => 'structural'],
    ];

    /**
     * Share a link through the device's share sheet, or copy it where there is none.
     *
     * @param  array<string, mixed>  $labels  String override for `copied`.
     *
     * @throws InvalidArgumentException If the duration or a label is invalid.
     */
    public function __construct(
        public ?string $url = null,
        public ?string $title = null,
        public ?string $text = null,
        public ?string $label = null,
        public array $labels = [],
        public int $duration = 2000,
        public string $variant = 'ghost',
        public ?string $size = null,
        public ?string $tooltipSide = null,
        public ?string $tooltipAlign = null,
        public ?Htmlable $stimulus = null,
    ) {
        if ($duration < 1 || $duration > 2_147_483_647) {
            throw new InvalidArgumentException('Share Button `duration` must be between 1 and 2147483647.');
        }

        $this->url = $url === null || trim($url) === '' ? null : trim($url);
        $this->label ??= DefaultText::get('share_button.share');
        $this->labels = ['copied' => DefaultText::get('share_button.copied')];
        foreach (array_intersect_key($labels, $this->labels) as $key => $copied) {
            if (! is_string($copied)) {
                throw new InvalidArgumentException("Share Button `labels.{$key}` must be a string.");
            }

            $this->labels[$key] = $copied;
        }
    }

    public function render(): View
    {
        return view('hotwire::component-views.copy-button', [
            'slotNames' => array_map(static fn (array $slot): string => $slot['name'], self::SLOTS),
            'value' => $this->url,
            'from' => null,
            'action' => 'share',
            'icon' => 'share',
            'shareTitle' => $this->title,
            'shareText' => $this->text,
        ]);
    }
}
