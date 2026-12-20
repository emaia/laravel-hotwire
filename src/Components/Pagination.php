<?php

namespace Emaia\LaravelHotwire\Components;

use Emaia\LaravelHotwire\Components\BaseComponent as Component;
use Emaia\LaravelHotwire\Support\DefaultText;
use Emaia\LaravelHotwire\Support\FrameTarget;
use Illuminate\Contracts\Pagination\CursorPaginator as CursorPaginatorContract;
use Illuminate\Contracts\Pagination\LengthAwarePaginator as LengthAwarePaginatorContract;
use Illuminate\Contracts\Pagination\Paginator as PaginatorContract;
use Illuminate\Contracts\Support\Htmlable;
use Illuminate\Pagination\UrlWindow;
use Illuminate\Support\Number;

class Pagination extends Component
{
    public const array SLOTS = [
        'root' => ['name' => 'pagination', 'kind' => 'visual'],
        'content' => ['name' => 'pagination-content', 'kind' => 'visual'],
        'item' => ['name' => 'pagination-item', 'kind' => 'visual'],
        'link' => ['name' => 'pagination-link', 'kind' => 'visual'],
        'previous' => ['name' => 'pagination-previous', 'kind' => 'visual'],
        'previous-label' => ['name' => 'pagination-previous-label', 'kind' => 'visual'],
        'next' => ['name' => 'pagination-next', 'kind' => 'visual'],
        'next-content' => ['name' => 'pagination-next-content', 'kind' => 'visual'],
        'next-label' => ['name' => 'pagination-next-label', 'kind' => 'visual'],
        'next-loading-content' => ['name' => 'pagination-next-loading-content', 'kind' => 'visual'],
        'next-loading-label' => ['name' => 'pagination-next-loading-label', 'kind' => 'visual'],
        'next-spinner' => ['name' => 'pagination-next-spinner', 'kind' => 'visual'],
        'next-icon' => ['name' => 'pagination-next-icon', 'kind' => 'visual'],
        'ellipsis' => ['name' => 'pagination-ellipsis', 'kind' => 'visual'],
        'page' => ['name' => 'pagination-page', 'kind' => 'visual'],
        'summary' => ['name' => 'pagination-summary', 'kind' => 'visual'],
        'status' => ['name' => 'pagination-status', 'kind' => 'structural'],
    ];

    public const string DEFAULT_ROOT_MARGIN = '300px';

    public const float DEFAULT_THRESHOLD = 1.0;

    public const string DEFAULT_LOAD_MORE_LABEL = 'Load more';

    public const string DEFAULT_LOADING_LABEL = 'Loading more';

    public const string DEFAULT_LOADED_LABEL = 'More results loaded';

    public const string DEFAULT_ERROR_LABEL = 'Loading failed';

    public function __construct(
        public PaginatorContract|CursorPaginatorContract|null $paginator = null,
        public string $label = 'Pagination',
        public string|object|bool|null $frame = null,
        public ?string $previousLabel = 'Previous',
        public ?string $nextLabel = 'Next',
        public string $ellipsisLabel = 'More pages',
        public string $display = 'full',
        public bool $turboStream = false,
        public bool $incremental = false,
        public bool $infinite = false,
        public string|bool|null $loadMoreLabel = self::DEFAULT_LOAD_MORE_LABEL,
        public string|bool|null $loadingLabel = self::DEFAULT_LOADING_LABEL,
        public ?string $appendTo = null,
        public ?string $scrollTo = null,
        public string $rootMargin = self::DEFAULT_ROOT_MARGIN,
        public float $threshold = self::DEFAULT_THRESHOLD,
        public ?Htmlable $stimulus = null,
        public string $previousAriaLabel = 'Go to previous page',
        public string $nextAriaLabel = 'Go to next page',
        public string $loadedLabel = self::DEFAULT_LOADED_LABEL,
        public string $errorLabel = self::DEFAULT_ERROR_LABEL,
        public bool|string|null $summary = false,
        public string $pageLabel = 'Page :current of :last',
    ) {
        $this->label = DefaultText::translate($this->label, 'pagination.label');
        $this->previousLabel = DefaultText::translate($this->previousLabel, 'pagination.previous');
        $this->nextLabel = DefaultText::translate($this->nextLabel, 'pagination.next');
        $this->ellipsisLabel = DefaultText::translate($this->ellipsisLabel, 'pagination.more_pages');
        $this->loadMoreLabel = DefaultText::translate($this->loadMoreLabel, 'pagination.load_more');
        $this->loadingLabel = DefaultText::translate($this->loadingLabel, 'pagination.loading_more');
        $this->previousAriaLabel = DefaultText::translate($this->previousAriaLabel, 'pagination.previous_page');
        $this->nextAriaLabel = DefaultText::translate($this->nextAriaLabel, 'pagination.next_page');
        $this->loadedLabel = DefaultText::translate($this->loadedLabel, 'pagination.loaded');
        $this->errorLabel = DefaultText::translate($this->errorLabel, 'pagination.failed');
        $this->pageLabel = DefaultText::translate($this->pageLabel, 'pagination.page_of');
        $this->frame = FrameTarget::normalize($this->frame);
    }

    public function render()
    {
        return view('hotwire::component-views.pagination', [
            'layouts' => $this->layouts(),
            'summaryText' => $this->summaryText(),
            'summarySlotName' => self::SLOTS['summary']['name'],
            'pageSlotName' => self::SLOTS['page']['name'],
            'slotName' => self::SLOTS['root']['name'],
            'statusSlotName' => self::SLOTS['status']['name'],
        ]);
    }

    public function shouldRender(): bool
    {
        if ($this->paginator !== null && $this->usesIncrementalLoading()) {
            return is_string($this->paginator->nextPageUrl());
        }

        return $this->paginator === null || $this->paginator->hasPages();
    }

    /**
     * @return array<int, array{type: string, label: string|null, url: string|null, active: bool, disabled: bool, size?: string}>
     */
    public function normalizedLinks(): array
    {
        if ($this->paginator === null) {
            return [];
        }

        $display = $this->resolvedDisplay();

        if ($display === 'responsive') {
            $display = 'full';
        }
        $links = [];

        if ($this->usesIncrementalLoading()) {
            $next = $this->controlLink('next', $this->paginator->nextPageUrl(), $this->nextControlLabel($display), $display);

            return $next['disabled'] ? [] : [$next];
        }

        if ($this->showsControls($display)) {
            $links[] = $this->controlLink('previous', $this->paginator->previousPageUrl(), $this->previousLabel, $display);
        }

        if ($this->paginator instanceof LengthAwarePaginatorContract && in_array($display, ['full', 'numbers'], true)) {
            array_push($links, ...$this->numberedLinks($this->paginator));
        }

        if ($this->showsControls($display)) {
            $links[] = $this->controlLink('next', $this->paginator->nextPageUrl(), $this->nextControlLabel($display), $display);
        }

        return $links;
    }

    private function resolvedDisplay(): string
    {
        $display = in_array($this->display, ['full', 'numbers', 'controls', 'icons', 'responsive'], true)
            ? $this->display
            : 'full';

        if (! $this->paginator instanceof LengthAwarePaginatorContract && in_array($display, ['full', 'numbers', 'responsive'], true)) {
            return 'controls';
        }

        return $display;
    }

    /**
     * Group the links by layout: one unnamed list, or a compact and a full list that the stylesheet swaps by width.
     *
     * @return array<string, array<int, array<string, mixed>>>
     */
    private function layouts(): array
    {
        $links = $this->normalizedLinks();

        if ($this->paginator === null || $this->usesIncrementalLoading() || $this->resolvedDisplay() !== 'responsive') {
            return ['' => $links];
        }

        return ['compact' => $this->compactLinks(), 'full' => $links];
    }

    /**
     * Return icon-only previous and next controls around a "Page 3 of 12" status.
     *
     * @return array<int, array<string, mixed>>
     */
    private function compactLinks(): array
    {
        /** @var LengthAwarePaginatorContract $paginator */
        $paginator = $this->paginator;

        return [
            $this->controlLink('previous', $paginator->previousPageUrl(), null, 'icons'),
            [
                'type' => 'page-status',
                'label' => strtr($this->pageLabel, [
                    ':current' => $this->formatNumber($paginator->currentPage()),
                    ':last' => $this->formatNumber($paginator->lastPage()),
                ]),
                'url' => null,
                'active' => true,
                'disabled' => false,
            ],
            $this->controlLink('next', $paginator->nextPageUrl(), null, 'icons'),
        ];
    }

    /**
     * Return the "1–20 of 340 results" line, or null when it is off or the paginator has no total.
     *
     * A string summary may hold Laravel plural choices ("…:total home|…:total homes"), chosen by the total.
     */
    private function summaryText(): ?string
    {
        if (! $this->paginator instanceof LengthAwarePaginatorContract) {
            return null;
        }

        $line = match (true) {
            $this->summary === true => 'hotwire::ui.pagination.summary',
            ! is_string($this->summary) => null,
            in_array(strtolower(trim($this->summary)), ['1', 'true', 'on', 'yes'], true) => 'hotwire::ui.pagination.summary',
            in_array(strtolower(trim($this->summary)), ['', '0', 'false', 'off', 'no'], true) => null,
            default => $this->summary,
        };

        if ($line === null) {
            return null;
        }

        $total = $this->paginator->total();

        return trans_choice($line, $total, [
            'first' => $this->formatNumber((int) $this->paginator->firstItem()),
            'last' => $this->formatNumber((int) $this->paginator->lastItem()),
            'total' => $this->formatNumber($total),
        ]);
    }

    /** Format a count in the app locale; without intl, leave digits ungrouped rather than guess a separator. */
    private function formatNumber(int $value): string
    {
        if (! class_exists(\NumberFormatter::class)) {
            return (string) $value;
        }

        return (string) Number::format($value, locale: app()->getLocale());
    }

    private function showsControls(string $display): bool
    {
        return in_array($display, ['full', 'controls', 'icons'], true);
    }

    /**
     * @return array<int, array{type: string, label: string, url: string|null, active: bool, disabled: bool}>
     */
    private function numberedLinks(LengthAwarePaginatorContract $paginator): array
    {
        $links = [];
        $window = UrlWindow::make($paginator);

        $elements = array_filter([
            $window['first'],
            is_array($window['slider']) ? '...' : null,
            $window['slider'],
            is_array($window['last']) ? '...' : null,
            $window['last'],
        ]);

        foreach ($elements as $element) {
            if (is_string($element)) {
                $links[] = [
                    'type' => 'ellipsis',
                    'label' => $this->ellipsisLabel,
                    'url' => null,
                    'active' => false,
                    'disabled' => true,
                ];

                continue;
            }

            foreach ($element as $page => $url) {
                $active = $paginator->currentPage() === (int) $page;

                $links[] = [
                    'type' => 'page',
                    'label' => (string) $page,
                    'url' => is_string($url) ? $url : null,
                    'active' => $active,
                    'disabled' => ! is_string($url) && ! $active,
                ];
            }
        }

        return $links;
    }

    /**
     * @return array{type: string, label: string|null, url: string|null, active: bool, disabled: bool, size: string}
     */
    private function controlLink(string $type, ?string $url, ?string $label, string $display): array
    {
        $label = $display === 'icons' ? null : $label;
        $hasLabel = $label !== null && $label !== '';

        return [
            'type' => $type,
            'label' => $label,
            'url' => $url,
            'active' => false,
            'disabled' => ! is_string($url),
            'size' => $hasLabel ? 'default' : 'icon',
        ];
    }

    private function nextControlLabel(string $display): ?string
    {
        if (! $this->usesIncrementalLoading()) {
            return $this->nextLabel;
        }

        return $display === 'icons' ? null : $this->loadMoreLabelValue();
    }

    public function usesIncrementalLoading(): bool
    {
        return $this->incremental || $this->infinite;
    }

    public function loadingLabelValue(): string
    {
        return $this->normalizedOptionalLabel($this->loadingLabel, DefaultText::get('pagination.loading_more'));
    }

    public function loadMoreAriaLabel(): string
    {
        $label = $this->loadMoreLabelValue();

        return $label === '' ? $this->nextAriaLabel : $label;
    }

    private function loadMoreLabelValue(): string
    {
        return $this->normalizedOptionalLabel($this->loadMoreLabel, DefaultText::get('pagination.load_more'));
    }

    private function normalizedOptionalLabel(string|bool|null $label, string $default): string
    {
        return match ($label) {
            true => $default,
            false, null => '',
            default => $label,
        };
    }
}
