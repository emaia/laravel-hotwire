<?php

use Emaia\LaravelHotwire\Tests\TestCase;
use Illuminate\Support\Facades\Blade;
use Illuminate\Support\Facades\File;
use Illuminate\Support\HtmlString;

require dirname(__DIR__, 3).'/vendor/autoload.php';

$testCase = new class('runTest') extends TestCase
{
    public function getEnvironmentSetUp($app): void
    {
        parent::getEnvironmentSetUp($app);
        config()->set('view.compiled', sys_get_temp_dir().'/hotwire-lazy-image-browser-'.bin2hex(random_bytes(8)));
    }

    public function renderFixture(string $surface): string
    {
        $this->setUp();

        try {
            $photo = Blade::render(<<<'BLADE'
                <hw:lazy-image id="thumb" src="/miniature.svg" alt="First photo"
                    :width="$width" :height="$height" fit="cover" :interval="$interval" :max-attempts="$maxAttempts" :timeout="$timeout" :ready="$ready"
                    :image-attributes="['data-image-key' => 'first']"
                    :labels="['unavailable' => 'The thumbnail is unavailable']" style="width: 160px; max-width: 100%">
                    @if ($custom)
                        <x-slot:loading>
                            @if ($gallery)
                                <img alt="" width="12" height="12" src="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg'/%3E">
                            @endif
                            <span>Preparing thumbnail</span>
                        </x-slot:loading>
                        <x-slot:unavailable><span>Try again later</span></x-slot:unavailable>
                    @endif
                </hw:lazy-image>
                BLADE, [
                'timeout' => $surface === 'timeout' ? 350 : 8000,
                'custom' => in_array($surface, ['custom', 'gallery', 'strip'], true),
                'gallery' => in_array($surface, ['gallery', 'strip'], true),
                'ready' => $surface === 'ready',
                'interval' => in_array($surface, ['slow', 'single'], true) ? 10000 : 60,
                'maxAttempts' => $surface === 'single' ? 1 : 2,
                'width' => $surface === 'fluid' ? null : 160,
                'height' => $surface === 'fluid' ? null : 120,
            ]);

            $wrapper = match ($surface) {
                'gallery', 'strip' => <<<'BLADE'
                    <hw:image-viewer id="gallery" label="Photos" motion="none" :thumbnails="$thumbnails">
                        <a href="/original.svg" aria-label="Open first photo" data-turbo="false" style="display: block">
                            {{ $photo }}
                        </a>
                        <a href="/other-original.svg" aria-label="Open second photo" data-turbo="false">
                            <img alt="Second photo" data-image-key="second">
                        </a>
                    </hw:image-viewer>
                    BLADE,
                'frame' => '<turbo-frame id="photos">{{ $photo }}</turbo-frame>',
                'offscreen' => '<div style="height: 3000px"></div>{{ $photo }}',
                'modal' => <<<'BLADE'
                    <hw:modal>
                        <hw:modal.trigger>Show thumbnail</hw:modal.trigger>
                        <hw:modal.content aria-label="Photo dialog">{{ $photo }}</hw:modal.content>
                    </hw:modal>
                    BLADE,
                'dropdown' => <<<'BLADE'
                    <hw:dropdown>
                        <hw:dropdown.trigger>Show thumbnail</hw:dropdown.trigger>
                        <hw:dropdown.content><div style="width: 160px">{{ $photo }}</div></hw:dropdown.content>
                    </hw:dropdown>
                    BLADE,
                default => '{{ $photo }}',
            };

            return Blade::render($wrapper, ['photo' => new HtmlString($photo), 'thumbnails' => $surface === 'strip']);
        } finally {
            File::deleteDirectory(config('view.compiled'));
        }
    }

    public function runTest(): void {}
};

echo $testCase->renderFixture($argv[1] ?? '');
