<?php

namespace Emaia\LaravelHotwire\Components;

use Emaia\LaravelHotwire\Components\BaseComponent as Component;
use Emaia\LaravelHotwire\Support\FrameTarget;
use Emaia\LaravelHotwire\Support\OverlayReturnRegion;
use Emaia\LaravelHotwire\Support\PolymorphicTag;
use Illuminate\Contracts\Support\Htmlable;
use InvalidArgumentException;

class Button extends Component
{
    public const array SLOTS = [
        'root' => ['name' => 'button', 'kind' => 'visual'],
        'content' => ['name' => 'button-content', 'kind' => 'structural'],
    ];

    private const array BUSY_LAYOUTS = ['auto', 'overlay'];

    public function __construct(
        public string $variant = 'default',
        public string $size = 'default',
        public string $type = 'button',
        public string $as = 'button',
        public string $slotName = self::SLOTS['root']['name'],
        public string|object|bool|null $frame = null,
        public ?string $hotkey = null,
        public ?string $tooltip = null,
        public ?string $tooltipSide = null,
        public ?string $tooltipAlign = null,
        public ?string $tooltipMotion = null,
        public ?string $tooltipEnabledWhen = null,
        public ?Htmlable $stimulus = null,
        public ?string $overlay = null,
        public ?string $overlaySide = null,
        public ?string $overlaySize = null,
        public ?string $overlayReturn = null,
        public bool $tooltipManual = false,
        public ?int $tooltipAutoCloseAfter = null,
        // Appended after the existing props: an earlier slot shifts every positional argument.
        public bool|string $busy = false,
        public ?int $busyDelay = null,
    ) {
        $this->frame = FrameTarget::normalize($this->frame);
        $this->as = PolymorphicTag::normalize($this->as, ['button', 'a'], 'button');
        $this->type = PolymorphicTag::buttonType($this->type);
        if ($overlayReturn !== null) {
            OverlayReturnRegion::name($overlayReturn);
        }
        $this->validateBusy();
    }

    public function render()
    {
        return view('hotwire::component-views.button');
    }

    public function data(): array
    {
        $data = parent::data();
        $data['buttonController'] = $this->buttonController();
        $data['buttonAction'] = $this->buttonAction();
        $data['buttonProtectedPrefixes'] = $this->buttonProtectedPrefixes();
        $data['hasTooltip'] = $this->hasTooltip();
        $data['busyLayout'] = $this->busyLayout();
        $data['busyDelayValue'] = $this->busyDelayValue();
        $data['contentSlotName'] = self::SLOTS['content']['name'];

        return $data;
    }

    private function busyLayout(): ?string
    {
        return match ($this->busy) {
            false => null,
            true => 'auto',
            default => strtolower(trim($this->busy)),
        };
    }

    private function busyDelayValue(): ?int
    {
        if ($this->busyLayout() === null) {
            return null;
        }

        $delay = $this->busyDelay ?? config('hotwire.button.busy_delay', 0);

        return is_int($delay) && $delay > 0 ? $delay : null;
    }

    private function validateBusy(): void
    {
        if ($this->busyLayout() === null) {
            return;
        }

        if (! in_array($this->busyLayout(), self::BUSY_LAYOUTS, true)) {
            throw new InvalidArgumentException('Button [busy] must be true or "overlay".');
        }

        if ($this->as !== 'button' || $this->type !== 'submit') {
            throw new InvalidArgumentException('Button [busy] requires a <button type="submit">; links and other buttons do not submit a form.');
        }

        if ($this->busyDelay !== null && $this->busyDelay < 0) {
            throw new InvalidArgumentException('Button [busy-delay] must be zero or a positive number of milliseconds.');
        }
    }

    private function buttonController(): ?string
    {
        $controllers = array_filter([
            $this->hasHotkey() ? 'hotkey' : null,
            $this->hasTooltip() ? 'tooltip' : null,
        ]);

        return $controllers === [] ? null : implode(' ', $controllers);
    }

    private function buttonAction(): ?string
    {
        $actions = $this->hotkeyActions();

        return $actions === [] ? null : implode(' ', $actions);
    }

    /** @return string[] */
    private function hotkeyActions(): array
    {
        if (! $this->hasHotkey()) {
            return [];
        }

        return array_map(
            static fn (string $hotkey): string => 'keydown.'.$hotkey.'@window->hotkey#click',
            array_map($this->normalizeHotkey(...), preg_split('/\s+/', trim($this->hotkey)) ?: [])
        );
    }

    /** @return string[] */
    private function buttonProtectedPrefixes(): array
    {
        return array_values(array_filter([
            $this->hasHotkey() ? 'data-hotkey-' : null,
            $this->hasTooltip() ? 'data-tooltip-' : null,
            $this->busyLayout() !== null ? 'data-busy' : null,
        ]));
    }

    private function hasHotkey(): bool
    {
        return $this->hotkey !== null && trim($this->hotkey) !== '';
    }

    private function hasTooltip(): bool
    {
        return $this->tooltip !== null;
    }

    private function normalizeHotkey(string $hotkey): string
    {
        return implode('+', array_map(
            static fn (string $part): string => strtolower($part) === 'cmd' ? 'meta' : strtolower($part),
            explode('+', $hotkey)
        ));
    }
}
