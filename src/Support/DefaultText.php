<?php

namespace Emaia\LaravelHotwire\Support;

use Illuminate\Support\Arr;

/**
 * Translate the package's built-in interface text through the `hotwire::ui` translation file.
 *
 * Component props keep their English text as the signature default, where `null` or an empty string may already mean
 * "no label". A prop still holding that English default is translated; any other value is the app's own text.
 * The English reference is the package's own file, not the translator, so an app that publishes and edits `en`
 * still gets its text.
 */
final class DefaultText
{
    /** @var array<string, mixed>|null */
    private static ?array $english = null;

    /** Return the translated text for a `hotwire::ui` key. */
    public static function get(string $key, array $replace = []): string
    {
        return __("hotwire::ui.{$key}", $replace);
    }

    /** Return the text for a key only where the app's locale differs from English, so English markup stays as it was. */
    public static function localized(string $key): ?string
    {
        $text = self::get($key);

        return $text === self::english($key) ? null : $text;
    }

    /** Translate a prop the caller left at the English default for the key, and return any other value untouched. */
    public static function translate(mixed $value, string $key): mixed
    {
        return is_string($value) && $value === self::english($key) ? self::get($key) : $value;
    }

    /** Return the package's built-in English text for a key, as the components and controllers default to it. */
    public static function english(string $key): ?string
    {
        // Immutable package data, so sharing it across Octane requests is safe.
        self::$english ??= require dirname(__DIR__, 2).'/resources/lang/en/ui.php';

        $text = Arr::get(self::$english, $key);

        return is_string($text) ? $text : null;
    }
}
