<?php

use Illuminate\Contracts\Debug\ExceptionHandler;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Blade;
use Illuminate\Support\Facades\Route;
use Illuminate\View\ViewException;
use Symfony\Component\HttpKernel\Exception\ConflictHttpException;

it('selects compact presentation in an HTTP action using the canonical overlay host', function (array $headers, bool $compact) {
    Route::get('/overlay-editor', function (Request $request) {
        return response()->json([
            'compact' => $request->wasFromOverlay(host: 'customer-editor'),
            'frame' => $request->turboFrameId(),
        ]);
    });

    $this->get('/overlay-editor', $headers)->assertOk()->assertExactJson([
        'compact' => $compact,
        'frame' => $headers['Turbo-Frame'] ?? null,
    ]);
})->with([
    'standalone page' => [[], false],
    'ordinary app Frame' => [['Turbo-Frame' => 'customer-details'], false],
    'ordinary Frame called modal' => [['Turbo-Frame' => 'modal'], false],
    'primary custom host' => [[
        'Turbo-Frame' => 'customer-editor--'.str_repeat('a', 32),
        'X-Hotwire-Overlay-Host' => 'customer-editor',
        'X-Hotwire-Overlay-Instance' => str_repeat('a', 32),
        'X-Hotwire-Overlay-Origin' => 'customer-editor--'.str_repeat('a', 32),
    ], true],
    'internal Frame owned by custom host' => [[
        'Turbo-Frame' => 'customer-details',
        'X-Hotwire-Overlay-Origin' => 'customer-editor--'.str_repeat('a', 32),
    ], true],
    'internal Frame owned by another host' => [[
        'Turbo-Frame' => 'customer-details',
        'X-Hotwire-Overlay-Origin' => 'modal--'.str_repeat('b', 32),
    ], false],
]);

// --- Invalid overlay context ---

/** Rebuild the handler so the application's configuration runs before the package's, as withExceptions() does. */
function configureApplicationExceptions(Closure $configure): void
{
    $handlerClass = get_class(app(ExceptionHandler::class));
    app()->singleton(ExceptionHandler::class, fn ($app) => tap(new $handlerClass($app), $configure));
    app()->forgetInstance(ExceptionHandler::class);
}

function recordReportedExceptions(): ArrayObject
{
    $reported = new ArrayObject;
    app(ExceptionHandler::class)->reportable(function (Throwable $e) use ($reported) {
        $reported[] = $e;
    });

    return $reported;
}

it('answers invalid overlay headers with 400 without reporting them', function (string $surface, array $headers) {
    view()->addLocation(__DIR__.'/../Fixtures/views');
    Route::get('/overlay-surface', fn (Request $request) => match ($surface) {
        'action' => response()->json(['overlay' => $request->wasFromOverlay()]),
        'origin' => response()->json(['origin' => $request->overlayOrigin()]),
        'layout' => Blade::render('<div>{{ request()->wasFromOverlay() ? "overlay" : "page" }}</div>'),
        'frame-or-page' => Blade::render('<x-hw::frame-or-page frame="customer-editor">Content</x-hw::frame-or-page>'),
        'extended layout' => view('overlay-context.page'),
    });
    $reported = recordReportedExceptions();

    $this->get('/overlay-surface', $headers)->assertStatus(400);

    expect($reported)->toHaveCount(0);
})->with(['action', 'origin', 'layout', 'frame-or-page', 'extended layout'])->with([
    'malformed origin' => [['Turbo-Frame' => 'customer-details', 'X-Hotwire-Overlay-Origin' => 'bogus']],
    'contradictory host and instance' => [[
        'Turbo-Frame' => 'customer-editor--'.str_repeat('a', 32),
        'X-Hotwire-Overlay-Host' => 'customer-editor',
        'X-Hotwire-Overlay-Instance' => str_repeat('b', 32),
    ]],
    'incomplete instance context' => [['X-Hotwire-Overlay-Host' => 'customer-editor']],
]);

it('answers 400 when a frame-only view is asked for an overlay host it does not declare', function () {
    $token = str_repeat('c', 32);
    Route::get('/overlay-surface', fn () => Blade::render('<x-hw::frame-or-page frame="customer-editor">Content</x-hw::frame-or-page>'));
    $reported = recordReportedExceptions();

    $this->get('/overlay-surface', [
        'Turbo-Frame' => 'forged--'.$token,
        'X-Hotwire-Overlay-Host' => 'forged',
        'X-Hotwire-Overlay-Instance' => $token,
    ])->assertStatus(400);

    expect($reported)->toHaveCount(0);
});

it('keeps an invalid host filter a reported server error', function () {
    Route::get('/overlay-surface', fn (Request $request) => response()->json(['overlay' => $request->wasFromOverlay(host: '-modal')]));
    $reported = recordReportedExceptions();

    $this->get('/overlay-surface')->assertStatus(500);

    expect($reported)->toHaveCount(1)
        ->and($reported[0])->toBeInstanceOf(InvalidArgumentException::class);
});

it('preserves application exception mappers registered before the package', function (string $mapped) {
    configureApplicationExceptions(fn ($handler) => $handler->map(
        $mapped,
        fn (Throwable $e) => new ConflictHttpException,
    ));
    Route::get('/overlay-surface', fn () => Blade::render('{{ throw new RuntimeException("Unrelated view failure") }}'));

    $this->get('/overlay-surface')->assertStatus(409);
})->with([ViewException::class, Exception::class]);

it('lets later application render callbacks handle unrelated view failures', function () {
    app(ExceptionHandler::class)->renderable(
        fn (ViewException $e) => response('application page', 418),
    );
    Route::get('/overlay-surface', fn () => Blade::render('{{ throw new RuntimeException("Unrelated view failure") }}'));

    $this->get('/overlay-surface')->assertStatus(418);
});
