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
        config()->set('view.compiled', sys_get_temp_dir().'/hotwire-repeater-browser-'.bin2hex(random_bytes(8)));
    }

    public function renderFixture(): string
    {
        $this->setUp();

        try {
            return Blade::render(<<<'BLADE'
                <form id="faq" data-controller="unsaved-changes" style="padding: 24px; display: grid; gap: 16px; max-width: 640px">
                    <hw:repeater name="questions" :max="3">
                        <hw:repeater.list style="display: grid; gap: 8px">
                            @foreach ($questions as $index => $question)
                                <hw:repeater.item :index="$index" style="display: flex; gap: 4px; align-items: center">
                                    <input aria-label="Question {{ $index }}" name="questions[{{ $index }}][question]" value="{{ $question }}">
                                    <hw:repeater.move direction="up" />
                                    <hw:repeater.move direction="down" />
                                    <hw:repeater.remove />
                                </hw:repeater.item>
                            @endforeach
                        </hw:repeater.list>
                        <hw:repeater.template>
                            <hw:repeater.item style="display: flex; gap: 4px; align-items: center">
                                <input aria-label="Question __INDEX__" name="questions[__INDEX__][question]">
                                <hw:repeater.move direction="up" />
                                <hw:repeater.move direction="down" />
                                <hw:repeater.remove />
                            </hw:repeater.item>
                        </hw:repeater.template>
                        <hw:repeater.empty :hidden="count($questions) > 0">No questions yet.</hw:repeater.empty>
                        <hw:repeater.add>Add question</hw:repeater.add>
                    </hw:repeater>
                </form>
                BLADE, ['questions' => [3 => 'Where?', 8 => 'When?']]);
        } finally {
            File::deleteDirectory(config('view.compiled'));
        }
    }

    public function runTest(): void {}
};

echo $testCase->renderFixture();
