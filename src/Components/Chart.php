<?php

namespace Emaia\LaravelHotwire\Components;

use Emaia\LaravelHotwire\Components\BaseComponent as Component;
use Emaia\LaravelHotwire\Support\StartWhen;
use Emaia\LaravelHotwire\Support\StimulusIdentifier;
use Illuminate\Contracts\Support\Htmlable;
use Illuminate\Support\Facades\Log;
use InvalidArgumentException;

class Chart extends Component
{
    public const array SLOTS = [
        'root' => ['name' => 'chart', 'kind' => 'structural'],
    ];

    public ?string $encodedOption;

    /**
     * @param  array<string, mixed>|null  $option  ECharts option (server-rendered, embedded as JSON)
     */
    public function __construct(
        public ?array $option = null,
        public ?string $url = null,
        public ?string $theme = null,
        public int $poll = 0,
        public string $height = '400px',
        public ?string $width = null,
        public string $class = '',
        public string $controller = 'chart',
        public ?Htmlable $stimulus = null,
        public ?string $start = null,
    ) {
        StimulusIdentifier::guard($controller, 'chart');
        $this->start = StartWhen::normalize($start, 'hw:chart');

        if ($option === null && ($url === null || $url === '')) {
            throw new InvalidArgumentException(
                'hw:chart requires either an `option` or a `url` prop.'
            );
        }

        $this->encodedOption = $option !== null
            ? json_encode($option, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES)
            : null;

        $this->warnIfOptionTooLarge();
    }

    public function render()
    {
        return view('hotwire::component-views.chart', [
            'slotName' => self::SLOTS['root']['name'],
        ]);
    }

    public function style(): string
    {
        return sprintf('width: %s; height: %s', $this->width ?? '100%', $this->height);
    }

    private function warnIfOptionTooLarge(): void
    {
        if ($this->encodedOption === null) {
            return;
        }

        if (! app()->environment('local')) {
            return;
        }

        $size = strlen($this->encodedOption);
        $threshold = 500_000;

        if ($size > $threshold) {
            Log::warning(sprintf(
                'hw:chart inline option JSON is %d bytes (>%d). Consider :url for better performance.',
                $size,
                $threshold,
            ));
        }
    }
}
