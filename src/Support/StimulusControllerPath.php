<?php

namespace Emaia\LaravelHotwire\Support;

final class StimulusControllerPath
{
    /** Derive a relative path's lazy-loader identifier, or return null for unsupported controller filenames. */
    public static function identifier(string $path): ?string
    {
        $logical = self::logicalPath($path);
        $name = preg_replace('/_controller\.(js|ts)$/', '', $logical);

        if ($name === null || $name === $logical) {
            return null;
        }

        return str_replace(['/', '_'], ['--', '-'], $name);
    }

    /** Normalize separators and strip through the first reserved controllers/ or components/ directory. */
    public static function logicalPath(string $path): string
    {
        $path = str_replace('\\', '/', $path);

        if (preg_match('#(?:^|/)(?:controllers|components)/#', $path, $match, PREG_OFFSET_CAPTURE) !== 1) {
            return $path;
        }

        $matched = $match[0][0];
        $offset = $match[0][1];

        return substr($path, $offset + strlen($matched));
    }
}
