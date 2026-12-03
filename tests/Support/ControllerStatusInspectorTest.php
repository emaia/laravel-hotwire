<?php

use Emaia\LaravelHotwire\Registry\HotwireRegistry;
use Emaia\LaravelHotwire\Support\ControllerOrigin;
use Emaia\LaravelHotwire\Support\ControllerResolver;
use Emaia\LaravelHotwire\Support\ControllerStatusInspector;
use Emaia\LaravelHotwire\Support\PackageMarker;
use Emaia\LaravelHotwire\Support\PublishedCopy;
use Illuminate\Filesystem\Filesystem;
use Illuminate\Support\Facades\File;

beforeEach(function () {
    $this->appBase = isolateAppPaths();
    $this->targetDir = resource_path('js/controllers');
    $this->registry = HotwireRegistry::make();
    $this->inspect = function (string $identifier) {
        $files = new Filesystem;
        $inspector = new ControllerStatusInspector(
            $files,
            new PackageMarker($files),
            new ControllerResolver($files, $this->registry, $this->targetDir),
            $this->targetDir,
            $this->registry->basePath(),
        );

        return $inspector->controller($this->registry->controller($identifier));
    };
});

afterEach(function () {
    releaseIsolatedAppPaths($this->appBase);
});

it('loads an unpublished package controller from vendor without flagging it', function () {
    $status = ($this->inspect)('modal');

    expect($status->origin)->toBe(ControllerOrigin::Package)
        ->and($status->copy)->toBe(PublishedCopy::Missing)
        ->and($status->label())->toBe('auto-loaded from vendor')
        ->and($status->needsAttention())->toBeFalse();
});

it('reports a published copy that matches the package as up to date', function () {
    File::ensureDirectoryExists($this->targetDir);
    File::copy($this->registry->controller('modal')->sourcePath($this->registry->basePath()), $this->targetDir.'/modal_controller.js');

    $status = ($this->inspect)('modal');

    expect($status->copy)->toBe(PublishedCopy::UpToDate)
        ->and($status->label())->toBe('up to date')
        ->and($status->needsAttention())->toBeFalse();
});

it('reports a stale package-owned copy as outdated', function () {
    File::ensureDirectoryExists($this->targetDir);
    File::put($this->targetDir.'/modal_controller.js', "// @hotwire-package\nexport default class {}");

    $status = ($this->inspect)('modal');

    expect($status->copy)->toBe(PublishedCopy::Outdated)
        ->and($status->label())->toBe('outdated')
        ->and($status->needsAttention())->toBeTrue();
});

it('reports a user-owned published copy as diverged without flagging it', function () {
    File::ensureDirectoryExists($this->targetDir);
    File::put($this->targetDir.'/modal_controller.js', 'export default class {}');

    $status = ($this->inspect)('modal');

    expect($status->copy)->toBe(PublishedCopy::Diverged)
        ->and($status->label())->toBe('diverged (user-owned)')
        ->and($status->needsAttention())->toBeFalse();
});

it('reports an application controller at another path as its own origin', function () {
    File::ensureDirectoryExists($this->targetDir.'/custom/controllers');
    File::put($this->targetDir.'/custom/controllers/modal_controller.js', 'export default class {}');

    $status = ($this->inspect)('modal');

    expect($status->origin)->toBe(ControllerOrigin::Application)
        ->and($status->overridePath)->toBe('custom/controllers/modal_controller.js')
        ->and($status->label())->toBe('application override (custom/controllers/modal_controller.js)')
        ->and($status->needsAttention())->toBeFalse();
});
