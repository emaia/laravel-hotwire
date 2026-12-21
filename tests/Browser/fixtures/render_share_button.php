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
        config()->set('view.compiled', sys_get_temp_dir().'/hotwire-share-button-browser-'.bin2hex(random_bytes(8)));
    }

    public function renderFixture(): string
    {
        $this->setUp();

        try {
            return Blade::render(<<<'BLADE'
                <div style="padding: 120px; display: grid; gap: 48px; justify-items: start">
                    <hw:share-button id="icon-share" url="https://example.com/houses/42" title="House 42" text="Look at this one" />
                    <hw:share-button id="page-share" variant="outline">Share page</hw:share-button>
                </div>
                BLADE);
        } finally {
            File::deleteDirectory(config('view.compiled'));
        }
    }

    public function runTest(): void {}
};

echo $testCase->renderFixture();
