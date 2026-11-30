<?php

namespace Emaia\LaravelHotwire\Support;

use Emaia\LaravelHotwire\Registry\ControllerDefinition;
use Emaia\LaravelHotwire\Registry\HotwireRegistry;
use Illuminate\Filesystem\Filesystem;
use RuntimeException;

final class ControllerResolver
{
    /** @var array<string, ResolvedController>|null */
    private ?array $applicationControllers = null;

    /** @var array<string, string[]> */
    private array $ambiguousApplicationControllers = [];

    public function __construct(
        private readonly Filesystem $files,
        private readonly HotwireRegistry $registry,
        private readonly string $appControllersPath,
    ) {}

    /** Resolve an application override or package controller by identifier. */
    public function resolve(string $identifier): ResolvedController
    {
        $application = $this->applicationControllers();

        if (isset($this->ambiguousApplicationControllers[$identifier])) {
            throw new RuntimeException(
                "Controller [{$identifier}] is ambiguous; found conventional candidates: "
                .implode(', ', $this->ambiguousApplicationControllers[$identifier]).'.',
            );
        }

        if (isset($application[$identifier])) {
            return $application[$identifier];
        }

        $controller = $this->registry->controller($identifier);

        if ($controller !== null) {
            return $this->packageController($controller);
        }

        throw new RuntimeException("Controller [{$identifier}] was not found in the application or Hotwire registry.");
    }

    /** @return array<string, ResolvedController> */
    public function applicationControllers(): array
    {
        if ($this->applicationControllers !== null) {
            return $this->applicationControllers;
        }

        if (! $this->files->isDirectory($this->appControllersPath)) {
            return $this->applicationControllers = [];
        }

        $candidates = [];

        foreach ($this->files->allFiles($this->appControllersPath) as $file) {
            $relative = str_replace('\\', '/', $file->getRelativePathname());

            $identifier = StimulusControllerPath::identifier($relative);

            if ($identifier === null) {
                continue;
            }

            $candidates[$identifier][] = './'.$relative;
        }

        $controllers = [];

        foreach ($candidates as $identifier => $paths) {
            sort($paths);

            if (count($paths) > 1) {
                $this->ambiguousApplicationControllers[$identifier] = $paths;

                continue;
            }

            $controllers[$identifier] = new ResolvedController(
                $identifier,
                ControllerOrigin::Application,
                $paths[0],
            );
        }

        ksort($controllers);

        return $this->applicationControllers = $controllers;
    }

    /** Normalize a controller path using the lazy-loader's reserved directory prefixes. */
    public static function logicalPath(string $path): string
    {
        return StimulusControllerPath::logicalPath($path);
    }

    /** Resolve a registry definition to its Vite loader path. */
    public function packageController(ControllerDefinition $controller): ResolvedController
    {
        $relative = (string) preg_replace('#^resources/js/controllers/#', '', $controller->source);

        return new ResolvedController(
            $controller->identifier,
            ControllerOrigin::Package,
            '../../../vendor/emaia/laravel-hotwire/resources/js/controllers/'.$relative,
        );
    }
}
