<?php

use Illuminate\Support\Facades\File;

beforeEach(function () {
    $this->appBase = isolateAppPaths();
    $this->targetDir = resource_path('js/controllers');
});

afterEach(function () {
    releaseIsolatedAppPaths($this->appBase);
});

it('runs successfully', function () {
    $this->artisan('hotwire:components')->assertSuccessful();
});

it('lists all registered components', function () {
    Artisan::call('hotwire:components');
    $output = Artisan::output();

    expect($output)->toContain('Modal')
        ->and($output)->toContain('Alert Dialog')
        ->and($output)->toContain('Field Group')
        ->and($output)->toContain('Toaster')
        ->and($output)->toContain('Toast')
        ->and($output)->toContain('Spinner')
        ->and($output)->toContain('Scroll Progress');
});

it('shows blade tags with current prefix', function () {
    $this->artisan('hotwire:components')
        ->expectsOutputToContain('<hw:modal>')
        ->expectsOutputToContain('<hw:alert-dialog>')
        ->expectsOutputToContain('<hw:field.group>')
        ->expectsOutputToContain('<hw:toast>')
        ->expectsOutputToContain('<hw:spinner>')
        ->expectsOutputToContain('<hw:scroll-progress>')
        ->assertSuccessful();
});

it('shows blade tags respecting custom prefix', function () {
    config()->set('hotwire.prefix', 'h');

    $this->artisan('hotwire:components')
        ->expectsOutputToContain('<h:modal>, <hw:modal>')
        ->assertSuccessful();
});

it('keeps component names and blade tags aligned with the docs listing', function () {
    Artisan::call('hotwire:components');
    $componentsOutput = Artisan::output();

    Artisan::call('hotwire:docs', ['--list' => true, '--component' => true]);
    $docsOutput = Artisan::output();

    preg_match_all('/^\|\s*(?<name>[^|]+?)\s*\|\s*(?<tag><hw:[^>]+>)\s*\|/m', $componentsOutput, $components);
    preg_match_all('/^\|\s*Component\s*\|\s*(?<name>[^|]+?)\s*\|\s*(?<tag><hw:[^>]+>)\s*\|/m', $docsOutput, $docs);

    $componentPairs = array_combine(array_map('trim', $components['name']), $components['tag']);
    $docsPairs = array_combine(array_map('trim', $docs['name']), $docs['tag']);
    ksort($componentPairs);
    ksort($docsPairs);

    expect($componentPairs)->toHaveKey('Toast', '<hw:toast>')
        ->and($componentPairs)->toBe($docsPairs);
});

it('shows stimulus controller identifiers', function () {
    $this->artisan('hotwire:components')
        ->expectsOutputToContain('alert-dialog')
        ->expectsOutputToContain('toaster')
        ->expectsOutputToContain('toast')
        ->expectsOutputToContain('scroll-progress')
        ->expectsOutputToContain('timeago')
        ->assertSuccessful();
});

it('shows dash for component with no controller dependency', function () {
    $this->artisan('hotwire:components')
        ->expectsOutputToContain('—')
        ->assertSuccessful();
});

it('shows controllers without a published copy as auto-loaded from vendor', function () {
    Artisan::call('hotwire:components');
    $output = Artisan::output();

    expect($output)->toContain('auto-loaded from vendor')
        ->not->toContain('not published');
});

it('shows a user-owned published controller as diverged rather than outdated', function () {
    File::ensureDirectoryExists($this->targetDir);
    File::put($this->targetDir.'/modal_controller.js', 'export default class {}');

    $this->artisan('hotwire:components')
        ->expectsOutputToContain('diverged (user-owned)')
        ->assertSuccessful();
});

it('shows an application controller at another path as an override', function () {
    File::ensureDirectoryExists($this->targetDir.'/custom/controllers');
    File::put($this->targetDir.'/custom/controllers/modal_controller.js', 'export default class {}');

    $this->artisan('hotwire:components')
        ->expectsOutputToContain('application override (custom/controllers/modal_controller.js)')
        ->assertSuccessful();
});

it('fails when the application defines a component controller twice', function () {
    File::ensureDirectoryExists($this->targetDir.'/custom/controllers');
    File::put($this->targetDir.'/modal_controller.js', 'export default class {}');
    File::put($this->targetDir.'/custom/controllers/modal_controller.js', 'export default class {}');

    $this->artisan('hotwire:components')
        ->expectsOutputToContain('Controller [modal] is ambiguous')
        ->assertFailed();
});

it('shows up to date when installed controller matches package version', function () {
    $source = realpath(__DIR__.'/../../resources/js/controllers/modal_controller.js');
    $target = $this->targetDir.'/modal_controller.js';
    File::ensureDirectoryExists(dirname($target));
    File::copy($source, $target);

    $this->artisan('hotwire:components')
        ->expectsOutputToContain('up to date')
        ->assertSuccessful();
});

it('shows outdated when installed controller differs from package version', function () {
    $target = $this->targetDir.'/modal_controller.js';
    File::ensureDirectoryExists(dirname($target));
    File::put($target, "// @hotwire-package\n// modified");

    $this->artisan('hotwire:components')
        ->expectsOutputToContain('outdated')
        ->assertSuccessful();
});

it('lists the toaster and toast controllers', function () {
    $this->artisan('hotwire:components')
        ->expectsOutputToContain('toaster')
        ->expectsOutputToContain('toast')
        ->assertSuccessful();
});

it('shows component name only on first row for each component', function () {
    // Artisan::call() captures output in Artisan::output(); $this->artisan() uses its own buffer
    Artisan::call('hotwire:components');
    $text = Artisan::output();
    $occurrences = substr_count($text, 'Toaster');
    expect($occurrences)->toBe(1);
});
