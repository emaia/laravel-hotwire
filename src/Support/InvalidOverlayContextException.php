<?php

namespace Emaia\LaravelHotwire\Support;

use InvalidArgumentException;
use Symfony\Component\HttpKernel\Exception\HttpExceptionInterface;

/**
 * Reject overlay request headers that are malformed, contradictory or unknown to the rendered view.
 *
 * The headers come from the client, so Laravel answers 400 and leaves them out of error reporting.
 */
final class InvalidOverlayContextException extends InvalidArgumentException implements HttpExceptionInterface
{
    public function getStatusCode(): int
    {
        return 400;
    }

    public function getHeaders(): array
    {
        return [];
    }

    /** Keep forged or stale client headers out of logs, including when a Blade view wraps the exception. */
    public function report(): void {}
}
