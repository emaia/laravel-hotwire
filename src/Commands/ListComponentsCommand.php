<?php

namespace Emaia\LaravelHotwire\Commands;

use Emaia\LaravelHotwire\Registry\HotwireRegistry;
use Emaia\LaravelHotwire\Support\ComponentAliases;
use Emaia\LaravelHotwire\Support\ControllerResolver;
use Emaia\LaravelHotwire\Support\ControllerStatusInspector;
use Emaia\LaravelHotwire\Support\PackageMarker;
use Illuminate\Console\Command;
use Illuminate\Filesystem\Filesystem;
use RuntimeException;

use function Laravel\Prompts\warning;

class ListComponentsCommand extends Command
{
    public $signature = 'hotwire:components';

    public $description = 'List available Hotwire components and their Stimulus controller dependencies';

    public function __construct(private Filesystem $files, private PackageMarker $marker)
    {
        parent::__construct();
    }

    public function handle(): int
    {
        $prefix = config('hotwire.prefix', 'hw');
        $targetBase = resource_path('js/controllers');
        $registry = HotwireRegistry::make();
        $inspector = new ControllerStatusInspector(
            $this->files,
            $this->marker,
            new ControllerResolver($this->files, $registry, $targetBase),
            $targetBase,
            $registry->basePath(),
        );

        $rows = [];

        foreach ($registry->components() as $component) {
            $bladeTag = implode(', ', $component->tags(ComponentAliases::prefixes($prefix)));
            $controllers = $registry->controllersForComponent($component);

            if ($controllers === []) {
                $rows[] = [$component->displayName(), $bladeTag, '—', '—'];

                continue;
            }

            $firstRow = true;

            foreach ($controllers as $controller) {
                try {
                    $status = $inspector->controller($controller)->label();
                } catch (RuntimeException $exception) {
                    warning($exception->getMessage());

                    return self::FAILURE;
                }

                $rows[] = [
                    $firstRow ? $component->displayName() : '',
                    $firstRow ? $bladeTag : '',
                    $controller->identifier,
                    $status,
                ];

                $firstRow = false;
            }
        }

        $this->table(['Name', 'Blade Tag', 'Controller', 'Status'], $rows);

        return self::SUCCESS;
    }
}
