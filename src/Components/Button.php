<?php

namespace Emaia\LaravelHotwire\Components;

use Emaia\LaravelHotwire\Components\BaseComponent as Component;
use Emaia\LaravelHotwire\Support\FrameTarget;
use Emaia\LaravelHotwire\Support\OverlayReturnRegion;
use Emaia\LaravelHotwire\Support\PolymorphicTag;
use Illuminate\Contracts\Support\Htmlable;
use Illuminate\View\ComponentAttributeBag;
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
        public ?string $command = null,
        public ?string $commandFor = null,
        public bool $commandExclusive = false,
    ) {
        $this->frame = FrameTarget::normalize($this->frame);
        $this->as = PolymorphicTag::normalize($this->as, ['button', 'a'], 'button');
        $this->type = PolymorphicTag::buttonType($this->type);
        if ($overlayReturn !== null) {
            OverlayReturnRegion::name($overlayReturn);
        }
        $this->validateBusy();
        $this->validateCommand();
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
        $data['resolveCommand'] = $this->resolvedCommand(...);

        return $data;
    }

    /**
     * Resolve the command this button sends to the element `command-for` names, if any.
     *
     * `open`, `close` and `toggle` become the package's `--open`, `--close` and `--toggle`; a value that already
     * starts with `--` is an application command and is sent unchanged.
     *
     * @return array{for?: string, command: string, expanded?: bool}|null
     */
    private function resolvedCommand(ComponentAttributeBag $attributes): ?array
    {
        if ($this->command === null) {
            return null;
        }

        // Raw commandfor/command attributes, as on a plain <button>, pass through untouched for native commands.
        if ($this->commandFor === null) {
            if ($this->commandExclusive || ! $attributes->has('commandfor')) {
                throw new InvalidArgumentException('Button [command] and [command-for] go together: the command and the id of the element it is sent to.');
            }

            return ['command' => $this->command];
        }

        $command = trim($this->command);
        $command = str_starts_with($command, '--') ? $command : '--'.$command;

        return [
            'for' => trim((string) $this->commandFor),
            'command' => $command,
            'expanded' => in_array($command, ['--open', '--toggle'], true),
        ];
    }

    private function validateCommand(): void
    {
        // A command without command-for may be a raw attribute next to commandfor, checked once attributes are known.
        if ($this->command !== null && $this->commandFor === null) {
            return;
        }

        if ($this->command === null && $this->commandFor === null) {
            if ($this->commandExclusive) {
                throw new InvalidArgumentException('Button [command-exclusive] requires [command] and [command-for].');
            }

            return;
        }

        $command = trim((string) $this->command);

        if ($command === '' || trim((string) $this->commandFor) === '') {
            throw new InvalidArgumentException('Button [command] and [command-for] go together: the command and the id of the element it is sent to.');
        }

        if (! in_array($command, ['open', 'close', 'toggle'], true) && ! preg_match('/^--[a-z0-9-]+$/i', $command)) {
            throw new InvalidArgumentException("Button [command] must be open, close, toggle or a custom command starting with --; [{$command}] given.");
        }

        if ($this->as !== 'button' || $this->type !== 'button') {
            throw new InvalidArgumentException('Button [command] requires a <button type="button">; commands do not run from links or submit buttons.');
        }

        if ($this->commandExclusive && ! in_array($command, ['open', 'toggle'], true)) {
            throw new InvalidArgumentException('Button [command-exclusive] requires [command] open or toggle.');
        }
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
