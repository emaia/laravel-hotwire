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
        config()->set('view.compiled', sys_get_temp_dir().'/hotwire-button-busy-browser-'.bin2hex(random_bytes(8)));
    }

    public function renderFixture(): string
    {
        $this->setUp();

        try {
            return Blade::render(<<<'BLADE'
                <form id="settings" action="/save" method="post" style="display: grid; gap: 16px; justify-items: start; padding: 32px">
                    <hw:button id="icon-save" type="submit" name="intent" value="icon" busy>
                        <hw:icon name="check" data-icon="inline-start" />
                        Save changes
                    </hw:button>
                    <hw:button id="text-save" type="submit" name="intent" value="text" busy>Sign in</hw:button>
                    <hw:button id="forced-overlay" type="submit" name="intent" value="overlay" busy="overlay">
                        <hw:icon name="send" data-icon="inline-start" />
                        Send <img alt="" width="12" height="12" src="data:image/gif;base64,R0lGODlhAQABAAAAACw=" style="background: red">
                    </hw:button>
                    <hw:button id="icon-only" type="submit" name="intent" value="icon-only" size="icon" busy aria-label="Archive">
                        <hw:icon name="archive" />
                    </hw:button>
                    <hw:button id="link-save" type="submit" name="intent" value="link" variant="link" busy>Save as draft</hw:button>
                    <hw:button id="was-disabled" type="submit" name="intent" value="disabled" busy disabled>Unavailable</hw:button>
                    <hw:button id="delayed" type="submit" name="intent" value="delayed" busy :busy-delay="400">Quick save</hw:button>
                    <hw:spinner id="form-spinner" busy-when="form" />
                </form>
                <header style="padding: 0 32px">
                    <hw:button id="header-save" type="submit" form="settings" name="intent" value="header" busy>
                        <hw:icon name="check" data-icon="inline-start" />
                        Save from header
                    </hw:button>
                </header>
                BLADE);
        } finally {
            File::deleteDirectory(config('view.compiled'));
        }
    }

    public function runTest(): void {}
};

echo $testCase->renderFixture();
