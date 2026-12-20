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
        config()->set('view.compiled', sys_get_temp_dir().'/hotwire-overlay-commands-browser-'.bin2hex(random_bytes(8)));
    }

    public function renderFixture(): string
    {
        $this->setUp();

        try {
            return Blade::render(<<<'BLADE'
                <header style="display: flex; gap: 8px; padding: 16px">
                    <hw:button id="open-modal" command="open" command-for="saved-searches">Saved searches</hw:button>
                    <hw:button id="open-sheet" command="open" command-for="site-menu">Menu</hw:button>
                    <hw:button id="toggle-popover" command="toggle" command-for="price-panel">Price</hw:button>
                    <hw:button id="open-dropdown" command="open" command-for="sort-menu">Sort</hw:button>
                    <hw:button id="open-bare" command="toggle" command-for="bare-panel">Help</hw:button>
                </header>

                <hw:modal id="saved-searches" motion="none">
                    <hw:modal.content>
                        <hw:modal.title>Saved searches</hw:modal.title>
                        <hw:button id="close-modal" command="close" command-for="saved-searches">Done</hw:button>
                    </hw:modal.content>
                </hw:modal>

                <hw:sheet id="site-menu" side="left" motion="none" close-when="(min-width: 900px)">
                    <hw:sheet.content>
                        <hw:sheet.title>Menu</hw:sheet.title>
                        <hw:button id="whatsapp" command="open" command-for="contact" command-exclusive>WhatsApp</hw:button>
                    </hw:sheet.content>
                </hw:sheet>

                <hw:modal id="contact" motion="none">
                    <hw:modal.content>
                        <hw:modal.title>Contact</hw:modal.title>
                        <input id="contact-name" aria-label="Name">
                    </hw:modal.content>
                </hw:modal>

                <div style="padding: 16px">
                    <hw:popover id="price-panel" motion="none">
                        <hw:popover.trigger>Price filter</hw:popover.trigger>
                        <hw:popover.content><button id="price-option" type="button">Up to 500k</button></hw:popover.content>
                    </hw:popover>

                    <hw:popover id="bare-panel" motion="none">
                        <hw:popover.content><p>Opened from the header only.</p></hw:popover.content>
                    </hw:popover>

                    <hw:alert-dialog id="confirm-delete" title="Delete item?" description="This cannot be undone." motion="none">
                        <button id="delete-item" type="button">Delete</button>
                    </hw:alert-dialog>

                    <hw:dropdown id="sort-menu" motion="none">
                        <hw:dropdown.trigger>Sort by</hw:dropdown.trigger>
                        <hw:dropdown.content>
                            <hw:dropdown.item>Newest</hw:dropdown.item>
                        </hw:dropdown.content>
                    </hw:dropdown>
                </div>
                BLADE);
        } finally {
            File::deleteDirectory(config('view.compiled'));
        }
    }

    public function runTest(): void {}
};

echo $testCase->renderFixture();
