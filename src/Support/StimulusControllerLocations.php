<?php

namespace Emaia\LaravelHotwire\Support;

use Illuminate\Filesystem\Filesystem;
use RuntimeException;
use Symfony\Component\Finder\Finder;

final class StimulusControllerLocations
{
    /**
     * Discover navigable application controllers and reject identifiers with multiple candidates.
     *
     * @return array<string, string>
     *
     * @throws RuntimeException When multiple application files map to the same identifier.
     */
    public static function discoverApp(Filesystem $files, string $basePath, string $controllersPath): array
    {
        if (! $files->isDirectory($controllersPath)) {
            return [];
        }

        $candidates = [];

        $finder = Finder::create()
            ->files()
            ->name('*_controller.js')
            ->name('*_controller.ts')
            ->in($controllersPath);

        foreach ($finder as $file) {
            $relative = str_replace('\\', '/', $file->getRelativePathname());
            $identifier = StimulusControllerPath::identifier($relative);

            if ($identifier === null) {
                continue;
            }

            $candidates[$identifier][$relative] = $file->getPathname();
        }

        ksort($candidates);
        $locations = [];

        foreach ($candidates as $identifier => $paths) {
            ksort($paths);

            if (count($paths) > 1) {
                throw new RuntimeException(
                    "Controller [{$identifier}] is ambiguous; found conventional candidates: "
                    .implode(', ', array_map(fn (string $path): string => './'.$path, array_keys($paths))).'.',
                );
            }

            $sourcePath = reset($paths);
            $locations[$identifier] = self::withClassDeclarationLine(
                self::projectRelativePath($basePath, $sourcePath),
                $sourcePath,
            );
        }

        return $locations;
    }

    /** Append the exported controller class line when the source can be inspected. */
    public static function withClassDeclarationLine(string $location, string $sourcePath): string
    {
        $source = @fopen($sourcePath, 'r');

        if ($source === false) {
            return $location;
        }

        try {
            $lineNumber = 0;

            while (($line = fgets($source)) !== false) {
                $lineNumber++;

                if (preg_match('/^\s*export\s+default\s+class\b/', $line) === 1) {
                    return $location.':'.$lineNumber;
                }
            }
        } finally {
            fclose($source);
        }

        return $location;
    }

    private static function projectRelativePath(string $basePath, string $path): string
    {
        $basePath = rtrim(str_replace('\\', '/', $basePath), '/').'/';
        $path = str_replace('\\', '/', $path);

        return str_starts_with($path, $basePath) ? substr($path, strlen($basePath)) : $path;
    }
}
