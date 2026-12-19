<?php

namespace Emaia\LaravelHotwire\Support;

/**
 * Translate the package's built-in interface text through the `hotwire::ui` translation file.
 *
 * Component props keep their English text as the signature default, where `null` or an empty string may already mean
 * "no label". A prop still holding that English default is translated; any other value is the app's own text.
 */
final class DefaultText
{
    /** Return the translated text for a `hotwire::ui` key. */
    public static function get(string $key, array $replace = []): string
    {
        return __("hotwire::ui.{$key}", $replace);
    }

    /** Return the text for a key only where the app's locale differs from English, so English markup stays as it was. */
    public static function localized(string $key): ?string
    {
        $text = self::get($key);

        return $text === trans("hotwire::ui.{$key}", [], 'en') ? null : $text;
    }

    /** Translate a prop the caller left at the English default for the key, and return any other value untouched. */
    public static function translate(mixed $value, string $key): mixed
    {
        return is_string($value) && $value === trans("hotwire::ui.{$key}", [], 'en') ? self::get($key) : $value;
    }
}
