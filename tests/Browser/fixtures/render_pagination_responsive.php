<?php

use Emaia\LaravelHotwire\Tests\TestCase;
use Illuminate\Pagination\LengthAwarePaginator;
use Illuminate\Support\Facades\Blade;
use Illuminate\Support\Facades\File;

require dirname(__DIR__, 3).'/vendor/autoload.php';

$testCase = new class('runTest') extends TestCase
{
    public function getEnvironmentSetUp($app): void
    {
        parent::getEnvironmentSetUp($app);
        config()->set('view.compiled', sys_get_temp_dir().'/hotwire-pagination-browser-'.bin2hex(random_bytes(8)));
    }

    public function renderFixture(): string
    {
        $this->setUp();

        try {
            $paginator = (new LengthAwarePaginator(range(1, 20), 2120, 20, 3, ['path' => '/search']))->onEachSide(1);

            return Blade::render(<<<'BLADE'
                <div id="narrow" style="width: 360px">
                    <hw:pagination :paginator="$paginator" display="responsive" summary />
                </div>
                <div id="wide" style="width: 900px">
                    <hw:pagination :paginator="$paginator" display="responsive" summary />
                </div>
                BLADE, ['paginator' => $paginator]);
        } finally {
            File::deleteDirectory(config('view.compiled'));
        }
    }

    public function runTest(): void {}
};

echo $testCase->renderFixture();
