<?php

use Emaia\LaravelHotwire\Registry\HotwireRegistry;
use Emaia\LaravelHotwire\Support\ControllerResolver;
use Illuminate\Filesystem\Filesystem;
use Illuminate\Support\Facades\File;

beforeEach(function () {
    $this->appBase = isolateAppPaths();
});

afterEach(function () {
    releaseIsolatedAppPaths($this->appBase);
});

it('generates ide json with package and app stimulus controller locations', function () {
    File::ensureDirectoryExists(resource_path('js/controllers/admin'));
    File::put(resource_path('js/controllers/gallery_controller.js'), <<<'JS'
import { Controller } from '@hotwired/stimulus'

export default class extends Controller {}
JS);
    File::put(resource_path('js/controllers/admin/photo_grid_controller.ts'), <<<'TS'
class BaseController {}

export default class PhotoGridController extends BaseController {}
TS);

    $this->artisan('hotwire:ide-json')->assertSuccessful();

    $json = json_decode(File::get(base_path('ide.json')), true, 512, JSON_THROW_ON_ERROR);
    $locations = $json['completions'][0]['options']['stringsWithLocation'];

    expect($locations['chart'])->toMatch('#^vendor/emaia/laravel-hotwire/resources/js/controllers/chart_controller\.js:\d+$#')
        ->and($locations['gallery'])->toBe('resources/js/controllers/gallery_controller.js:3')
        ->and($locations['admin--photo-grid'])->toBe('resources/js/controllers/admin/photo_grid_controller.ts:3');
});

it('lets app controllers override package controller locations', function () {
    File::ensureDirectoryExists(resource_path('js/controllers'));
    File::put(resource_path('js/controllers/chart_controller.js'), '// local chart');

    $this->artisan('hotwire:ide-json')->assertSuccessful();

    $json = json_decode(File::get(base_path('ide.json')), true, 512, JSON_THROW_ON_ERROR);
    $locations = $json['completions'][0]['options']['stringsWithLocation'];

    expect($locations['chart'])->toBe('resources/js/controllers/chart_controller.js');
});

it('uses resolver identifiers for reserved and nested controller paths', function (string $relative, string $identifier, string $extension) {
    $relative .= '_controller.'.$extension;
    File::ensureDirectoryExists(dirname(resource_path('js/controllers/'.$relative)));
    File::put(resource_path('js/controllers/'.$relative), "export default class {}\n");

    $this->artisan('hotwire:ide-json')->assertSuccessful();

    $json = json_decode(File::get(base_path('ide.json')), true, 512, JSON_THROW_ON_ERROR);
    $locations = $json['completions'][0]['options']['stringsWithLocation'];
    $resolver = new ControllerResolver(new Filesystem, HotwireRegistry::make(), resource_path('js/controllers'));

    expect($resolver->resolve($identifier)->loaderPath)->toBe('./'.$relative)
        ->and($locations)->toHaveKey($identifier)
        ->and($locations[$identifier])->toBe('resources/js/controllers/'.$relative.':1');
})->with([
    'nested' => ['admin/photo_grid', 'admin--photo-grid'],
    'controllers prefix' => ['admin/controllers/photo_grid', 'photo-grid'],
    'components prefix' => ['admin/components/photo_grid', 'photo-grid'],
    'first reserved prefix only' => ['controllers/admin/components/photo_grid', 'admin--components--photo-grid'],
    'components before controllers' => ['components/admin/controllers/photo_grid', 'admin--controllers--photo-grid'],
    'non-reserved directory' => ['my_controllers/photo_grid', 'my-controllers--photo-grid'],
])->with(['js', 'ts']);

it('rejects ambiguous controller locations without replacing ide json', function (array $paths, string $identifier) {
    $original = '{"custom":"preserved"}';
    File::put(base_path('ide.json'), $original);

    foreach (array_reverse($paths) as $path) {
        File::ensureDirectoryExists(dirname(resource_path('js/controllers/'.$path)));
        File::put(resource_path('js/controllers/'.$path), "export default class {}\n");
    }

    sort($paths);
    $candidates = array_map(fn (string $path): string => './'.$path, $paths);
    $message = "Controller [{$identifier}] is ambiguous; found conventional candidates: ".implode(', ', $candidates).'.';
    $resolver = new ControllerResolver(new Filesystem, HotwireRegistry::make(), resource_path('js/controllers'));

    expect(fn () => $resolver->resolve($identifier))->toThrow(RuntimeException::class, $message);

    $this->artisan('hotwire:ide-json')
        ->expectsOutputToContain($message)
        ->assertFailed();

    expect(File::get(base_path('ide.json')))->toBe($original);
})->with([
    'extension collision' => [['admin/photo_grid_controller.js', 'admin/photo_grid_controller.ts'], 'admin--photo-grid'],
    'normalized name collision' => [['photo_grid_controller.js', 'photo-grid_controller.js'], 'photo-grid'],
    'reserved prefix collision' => [['admin/controllers/photo_grid_controller.js', 'photo_grid_controller.ts'], 'photo-grid'],
    'ambiguous package override' => [['admin/components/chart_controller.js', 'chart_controller.ts'], 'chart'],
    'three candidates' => [['a/components/photo_grid_controller.js', 'photo_grid_controller.js', 'photo_grid_controller.ts'], 'photo-grid'],
]);

it('reports the first ambiguous identifier in sorted order without creating ide json', function () {
    foreach (['z_controller.ts', 'z_controller.js', 'a_controller.ts', 'a_controller.js'] as $path) {
        File::ensureDirectoryExists(resource_path('js/controllers'));
        File::put(resource_path('js/controllers/'.$path), "export default class {}\n");
    }

    $this->artisan('hotwire:ide-json')
        ->expectsOutputToContain('Controller [a] is ambiguous; found conventional candidates: ./a_controller.js, ./a_controller.ts.')
        ->assertFailed();

    expect(File::exists(base_path('ide.json')))->toBeFalse();
});

it('merges hotwire metadata into an existing ide json', function () {
    File::put(base_path('ide.json'), json_encode([
        '$schema' => 'https://laravel-ide.com/schema/laravel-ide-v2.json',
        'blade' => [
            'components' => [
                'list' => [
                    ['name' => 'panel', 'namespace' => 'app', 'className' => '\\App\\View\\Components\\Panel'],
                    ['name' => 'old-button', 'namespace' => 'hw', 'className' => '\\Old\\Button'],
                ],
                'phpNamespaces' => [
                    ['phpNamespace' => '\\App\\View\\Components', 'prefix' => 'app:', 'ignoreBladeComponentPrefix' => true],
                ],
            ],
        ],
        'completions' => [
            [
                'complete' => 'staticStrings',
                'condition' => [['functionNames' => ['foo'], 'parameters' => [1]]],
                'options' => ['strings' => ['bar']],
            ],
        ],
    ], JSON_PRETTY_PRINT));

    $this->artisan('hotwire:ide-json')->assertSuccessful();

    $json = json_decode(File::get(base_path('ide.json')), true, 512, JSON_THROW_ON_ERROR);
    $components = collect($json['blade']['components']['list']);

    expect($components->contains(fn (array $component): bool => $component['namespace'] === 'app' && $component['name'] === 'panel'))->toBeTrue()
        ->and($components->contains(fn (array $component): bool => $component['namespace'] === 'hw' && $component['name'] === 'old-button'))->toBeTrue()
        ->and($components->contains(fn (array $component): bool => $component['namespace'] === 'hw' && $component['name'] === 'button'))->toBeFalse()
        ->and($json['completions'])->toHaveCount(8);
});
