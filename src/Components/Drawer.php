<?php

namespace Emaia\LaravelHotwire\Components;

use Emaia\LaravelHotwire\Components\BaseComponent as Component;
use Emaia\LaravelHotwire\Support\ComponentId;
use Emaia\LaravelHotwire\Support\FieldContext;
use Emaia\LaravelHotwire\Support\FrameTarget;
use Emaia\LaravelHotwire\Support\OverlayLabelContext;
use Emaia\LaravelHotwire\Support\StimulusAttributes;
use Illuminate\Contracts\Support\Htmlable;
use Illuminate\View\ComponentAttributeBag;

class Drawer extends Component
{
    public const array SLOTS = [
        'overlay' => ['name' => 'drawer-overlay', 'kind' => 'structural'],
        'trigger' => ['name' => 'drawer-trigger', 'kind' => 'visual'],
        'backdrop' => ['name' => 'drawer-backdrop', 'kind' => 'visual'],
        'popup' => ['name' => 'drawer-popup', 'kind' => 'visual'],
        'content' => ['name' => 'drawer-content', 'kind' => 'visual'],
        'header' => ['name' => 'drawer-header', 'kind' => 'visual'],
        'title' => ['name' => 'drawer-title', 'kind' => 'visual'],
        'description' => ['name' => 'drawer-description', 'kind' => 'visual'],
        'footer' => ['name' => 'drawer-footer', 'kind' => 'visual'],
        'close' => ['name' => 'drawer-close', 'kind' => 'visual'],
        'root' => ['name' => 'drawer', 'kind' => 'structural'],
    ];

    private const DIRECTIONS = ['up', 'right', 'down', 'left'];

    private OverlayLabelContext $overlayLabelContext;

    public string $axis;

    public function __construct(
        public string|object $id = '',
        public string $direction = 'down',
        public ?string $side = null,
        public string $size = '',
        public string|object|bool|null $frame = null,
        public bool $backdrop = true,
        public string $motion = 'default',
        public bool $lockScroll = true,
        public bool $closeOnEscape = true,
        public bool $closeOnClickOutside = true,
        public ?Htmlable $stimulus = null,
        public bool $viewTransition = false,
        public ?string $ariaLabel = null,
        public ?string $ariaLabelledby = null,
        public ?string $ariaDescription = null,
        public ?string $ariaDescribedby = null,
        public string $initialFocus = 'auto',
        // Appended after the existing props: an earlier slot shifts every positional argument.
        public ?string $closeWhen = null,
    ) {
        $this->frame = FrameTarget::normalize($this->frame);
        $this->id = app(ComponentId::class)->resolve($this->id, 'hw-drawer', 'drawer', $this->frame);

        if ($this->frame !== null && $this->frame === $this->id) {
            throw new \InvalidArgumentException('The drawer root id and frame id must be different.');
        }

        $this->overlayLabelContext = new OverlayLabelContext(
            $this->id,
            'drawer',
            $this->frame === null ? [] : [$this->frame],
        );

        $this->direction = $this->normalizeDirection($this->side ?? $this->direction);
        $this->axis = in_array($this->direction, ['left', 'right'], true) ? 'x' : 'y';

        if (! in_array($this->direction, self::DIRECTIONS, true)) {
            throw new \InvalidArgumentException('Drawer direction must be one of: '.implode(', ', self::DIRECTIONS).". Got: {$this->direction}");
        }

        $this->motion = in_array($this->motion, ['default', 'none'], true) ? $this->motion : 'default';
        $this->initialFocus = in_array($this->initialFocus, ['auto', 'dialog', 'first-focusable', 'none'], true)
            ? $this->initialFocus
            : 'auto';
    }

    public function render()
    {
        return view('hotwire::component-views.drawer');
    }

    /** @return array<string, mixed> */
    public function data(): array
    {
        $data = parent::data();
        $data['compute'] = $this->computeResolved(...);
        $data['drawerId'] = $this->id;
        $data['drawerDirection'] = $this->direction;
        $data['drawerAxis'] = $this->axis;
        $data['drawerBackdrop'] = $this->backdrop;
        $data['drawerFrame'] = $this->frame;
        $data['drawerMotion'] = $this->motion;
        $data['drawerViewTransition'] = $this->viewTransition;
        $data['drawerInitialFocus'] = $this->initialFocus;
        $data = array_replace($data, OverlayLabelContext::boundaryData());
        $data['drawerOverlayLabelContext'] = $this->overlayLabelContext;
        $data['drawerAriaLabel'] = $this->ariaLabel;
        $data['drawerAriaLabelledby'] = $this->ariaLabelledby;
        $data['drawerAriaDescription'] = $this->ariaDescription;
        $data['drawerAriaDescribedby'] = $this->ariaDescribedby;
        $data = array_replace($data, FieldContext::boundaryData());

        unset(
            $data['id'],
            $data['direction'],
            $data['side'],
            $data['size'],
            $data['axis'],
            $data['backdrop'],
            $data['frame'],
            $data['lockScroll'],
            $data['closeOnEscape'],
            $data['closeOnClickOutside'],
            $data['stimulus'],
            $data['motion'],
            $data['viewTransition'],
            $data['ariaLabel'],
            $data['ariaLabelledby'],
            $data['ariaDescription'],
            $data['ariaDescribedby'],
            $data['initialFocus'],
            $data['closeWhen'],
        );

        return $data;
    }

    /** @return array<string, mixed> */
    private function computeResolved(ComponentAttributeBag $attributes): array
    {
        return [
            'drawerAttributes' => StimulusAttributes::merge([
                'id' => $this->id,
                'data-slot' => self::SLOTS['root']['name'],
                'data-controller' => 'drawer',
                'data-hotwire-overlay-host' => $this->frame,
                'data-drawer-lock-scroll-value' => $this->lockScroll ? 'true' : 'false',
                'data-drawer-close-on-escape-value' => $this->closeOnEscape ? 'true' : 'false',
                'data-drawer-close-on-click-outside-value' => $this->closeOnClickOutside ? 'true' : 'false',
                'data-drawer-initial-focus-value' => $this->initialFocus,
                'data-drawer-close-when-value' => $this->closeWhen(),
                'data-drawer-lock-scroll-class' => 'overflow-hidden',
                'data-action' => 'turbo:before-cache@window->drawer#closeForCache',
                'style' => $this->style(),
            ], $attributes, $this->stimulus, protectedPrefixes: ['data-drawer-', 'data-hotwire-overlay-host']),
        ];
    }

    private function style(): string
    {
        if ($this->axis === 'x') {
            $width = $this->size !== '' ? $this->size : '75vw';
            $maxWidth = $this->size !== '' ? $this->size : '24rem';

            return "--drawer-width: {$width}; --drawer-max-width: {$maxWidth}";
        }

        $height = $this->size !== '' ? $this->size : 'auto';

        return "--drawer-height: {$height}";
    }

    private function normalizeDirection(string $direction): string
    {
        return match ($direction) {
            'top' => 'up',
            'bottom' => 'down',
            default => $direction,
        };
    }

    private function closeWhen(): ?string
    {
        $query = trim((string) $this->closeWhen);

        return $query === '' ? null : $query;
    }
}
