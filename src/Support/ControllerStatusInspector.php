<?php

namespace Emaia\LaravelHotwire\Support;

use Emaia\LaravelHotwire\Registry\ControllerDefinition;
use Illuminate\Filesystem\Filesystem;

/** Compute the controller status shared by hotwire:components and hotwire:check. */
final readonly class ControllerStatusInspector
{
    public function __construct(
        private Filesystem $files,
        private PackageMarker $marker,
        private ControllerResolver $resolver,
        private string $targetBase,
        private string $packageBasePath,
    ) {}

    /**
     * Resolve where a package controller loads from and compare its published copy.
     *
     * @throws \RuntimeException When the application defines the controller more than once.
     */
    public function controller(ControllerDefinition $controller): ControllerStatus
    {
        $sourceFile = $controller->sourcePath($this->packageBasePath);
        $targetFile = $controller->relativeDir() === ''
            ? "{$this->targetBase}/{$controller->filename()}"
            : "{$this->targetBase}/{$controller->relativeDir()}/{$controller->filename()}";

        $resolved = $this->resolver->resolve($controller->identifier);
        $overridePath = null;

        if ($resolved->origin === ControllerOrigin::Application) {
            $relative = substr($resolved->loaderPath, 2);

            if ($this->targetBase.'/'.$relative !== $targetFile) {
                $overridePath = $relative;
            }
        }

        return new ControllerStatus(
            $controller->identifier,
            $resolved->origin,
            $this->publishedCopy($targetFile, $sourceFile),
            $overridePath,
            $sourceFile,
            $targetFile,
        );
    }

    /** Compare an application file with the package file it was published from. */
    public function publishedCopy(string $targetFile, string $sourceFile): PublishedCopy
    {
        if (! $this->files->exists($targetFile)) {
            return PublishedCopy::Missing;
        }

        if (! $this->files->exists($sourceFile) || $this->files->hash($sourceFile) === $this->files->hash($targetFile)) {
            return PublishedCopy::UpToDate;
        }

        return $this->marker->isPackageOwned($targetFile)
            ? PublishedCopy::Outdated
            : PublishedCopy::Diverged;
    }
}
