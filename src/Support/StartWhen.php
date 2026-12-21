<?php

namespace Emaia\LaravelHotwire\Support;

use InvalidArgumentException;

/**
 * Defer a component's controller, and the library it loads, until the component nears the screen.
 */
final class StartWhen
{
    /**
     * Normalize a component's `start` prop.
     *
     * @throws InvalidArgumentException If the value is not `visible` or null.
     */
    public static function normalize(?string $start, string $component): ?string
    {
        if ($start === null) {
            return null;
        }

        $start = strtolower(trim($start));
        if ($start !== 'visible') {
            throw new InvalidArgumentException("{$component} `start` must be `visible` or null; [{$start}] given.");
        }

        return $start;
    }

    /**
     * Return the attributes that mount the controller now, or once the element nears the screen.
     *
     * @return array<string, string|null>
     */
    public static function attributes(?string $start, string $controller): array
    {
        if ($start !== 'visible') {
            return ['data-controller' => $controller];
        }

        return [
            'data-controller' => 'start-visible',
            'data-start-visible-controller-value' => $controller,
        ];
    }
}
