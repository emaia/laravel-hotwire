<?php

use Emaia\LaravelHotwire\Support\ControllerResolver;
use Emaia\LaravelHotwire\Support\StimulusControllerPath;

it('shares logical path normalization with the resolver compatibility API', function (string $path, string $logical) {
    expect(StimulusControllerPath::logicalPath($path))->toBe($logical)
        ->and(ControllerResolver::logicalPath($path))->toBe($logical);
})->with([
    ['admin/photo_grid_controller.js', 'admin/photo_grid_controller.js'],
    ['admin/controllers/photo_grid_controller.ts', 'photo_grid_controller.ts'],
    ['admin\\components\\photo_grid_controller.js', 'photo_grid_controller.js'],
    ['controllers/admin/components/photo_grid_controller.ts', 'admin/components/photo_grid_controller.ts'],
    ['my_controllers/photo_grid_controller.js', 'my_controllers/photo_grid_controller.js'],
]);

it('normalizes conventional controller identifiers across path separators', function (string $extension) {
    expect(StimulusControllerPath::identifier('admin\\photo_grid_controller.'.$extension))->toBe('admin--photo-grid')
        ->and(StimulusControllerPath::identifier('admin\\components\\photo_grid_controller.'.$extension))->toBe('photo-grid');
})->with(['js', 'ts']);

it('ignores paths outside the conventional controller filenames', function (string $path) {
    expect(StimulusControllerPath::identifier($path))->toBeNull();
})->with(['_focus_trap.js', 'index.js', 'report-controller.js', 'report_controller.jsx', 'report_controller.ts.map']);
