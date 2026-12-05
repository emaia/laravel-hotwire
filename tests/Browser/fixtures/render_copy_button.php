<?php

use Emaia\LaravelHotwire\Tests\TestCase;
use Illuminate\Support\Facades\Blade;
use Illuminate\Support\Facades\File;

require dirname(__DIR__, 3).'/vendor/autoload.php';

$testCase = new class('runTest') extends TestCase
{
    public function getEnvironmentSetUp($app): void
    {
        parent::getEnvironmentSetUp($app);
        config()->set('view.compiled', sys_get_temp_dir().'/hotwire-copy-button-browser-'.bin2hex(random_bytes(8)));
    }

    public function renderFixture(): string
    {
        $this->setUp();

        try {
            return Blade::render(<<<'BLADE'
                <div style="padding: 120px; display: grid; gap: 48px; justify-items: start">
                    <div style="display: flex; align-items: center; gap: 8px">
                        <h1 id="order-number" style="margin: 0">OS-20261204-186-00132 <small>Received</small></h1>
                        <hw:copy-button id="icon-copy" value="OS-20261204-186-00132" label="Copy order number" size="icon-sm" />
                    </div>
                    <hw:copy-button id="text-copy" value="OS-1" variant="outline" size="sm">Copy number</hw:copy-button>
                    <hw:copy-button id="from-copy" from="#order-number" label="Copy heading" />
                    <pre id="snippet">first line&#10;    indented second line</pre>
                    <hw:copy-button id="snippet-copy" from="#snippet" label="Copy snippet" />
                    <a href="#elsewhere">Elsewhere</a>
                </div>
                BLADE);
        } finally {
            File::deleteDirectory(config('view.compiled'));
        }
    }

    public function runTest(): void {}
};

echo $testCase->renderFixture();
