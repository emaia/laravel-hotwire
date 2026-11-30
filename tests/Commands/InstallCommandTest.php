<?php

use Emaia\LaravelHotwire\Registry\HotwireRegistry;
use Emaia\LaravelHotwire\Support\CssPresetFiles;
use Emaia\LaravelHotwire\Support\LoaderStub;
use Illuminate\Filesystem\Filesystem;
use Illuminate\Support\Facades\File;

dataset('css presets', fn () => collect(glob(__DIR__.'/../../resources/css/presets/*.css') ?: [])
    ->mapWithKeys(fn (string $path): array => [pathinfo($path, PATHINFO_FILENAME) => [pathinfo($path, PATHINFO_FILENAME)]])
    ->all());

dataset('synthetic css presets', fn () => collect(syntheticCssPresetFiles()->names())
    ->mapWithKeys(fn (string $preset): array => [$preset => [$preset]])
    ->all());

beforeEach(function () {
    $this->appBase = isolateAppPaths();
    $this->stubBase = realpath(__DIR__.'/../../stubs/resources');
    $this->packageJsonPath = base_path('package.json');
});

afterEach(function () {
    releaseIsolatedAppPaths($this->appBase);
});

// --- Phase 1: Basic copy ---

it('copies all stub files to resources directory', function () {
    File::put($this->packageJsonPath, json_encode(['name' => 'test'], JSON_PRETTY_PRINT));

    $this->artisan('hotwire:install --no-interaction')
        ->assertSuccessful();

    $expectedFiles = [
        'css/app.css',
        'js/app.js',
        'js/controllers/index.js',
        'js/hotwire/index.js',
        'js/hotwire/stimulus.js',
        'js/hotwire/turbo.js',
    ];

    foreach ($expectedFiles as $file) {
        $target = resource_path($file);
        expect(File::exists($target))->toBeTrue("Expected {$file} to exist");

        $source = $this->stubBase.DIRECTORY_SEPARATOR.str_replace('/', DIRECTORY_SEPARATOR, $file);
        expect(normalizeLineEndings(File::get($target)))->toBe(normalizeLineEndings(File::get($source)));
    }
});

function normalizeLineEndings(string $content): string
{
    return str_replace(["\r\n", "\r"], "\n", $content);
}

it('creates necessary subdirectories', function () {
    File::put($this->packageJsonPath, json_encode(['name' => 'test'], JSON_PRETTY_PRINT));

    $this->artisan('hotwire:install --no-interaction')
        ->assertSuccessful();

    expect(File::isDirectory(resource_path('js/hotwire')))->toBeTrue()
        ->and(File::isDirectory(resource_path('js/libs')))->toBeFalse()
        ->and(File::isDirectory(resource_path('js/controllers')))->toBeTrue()
        ->and(File::isDirectory(resource_path('css')))->toBeTrue();
});

it('generates laravel idea metadata during js install', function () {
    File::put($this->packageJsonPath, json_encode(['name' => 'test'], JSON_PRETTY_PRINT));
    File::ensureDirectoryExists(resource_path('js/controllers'));
    File::put(resource_path('js/controllers/gallery_controller.js'), '// gallery');

    $this->artisan('hotwire:install --only=js --no-interaction')
        ->assertSuccessful();

    $json = json_decode(File::get(base_path('ide.json')), true, 512, JSON_THROW_ON_ERROR);
    $locations = $json['completions'][0]['options']['stringsWithLocation'];

    expect($locations['gallery'])->toBe('resources/js/controllers/gallery_controller.js');
});

// --- Phase 2: Conflict detection ---

it('wires a comment-only JavaScript entrypoint without force or a prompt', function (string $contents, string $expectedPrefix) {
    File::ensureDirectoryExists(resource_path('js'));
    File::put(resource_path('js/app.js'), $contents);

    $this->artisan('hotwire:install --no-interaction --skip-install')
        ->doesntExpectOutputToContain('File "js/app.js" already exists')
        ->assertSuccessful();

    $stub = File::get($this->stubBase.'/js/app.js');
    expect(File::get(resource_path('js/app.js')))->toBe($expectedPrefix.$stub);

    $this->artisan('hotwire:install --no-interaction --skip-install')->assertSuccessful();

    expect(File::get(resource_path('js/app.js')))->toBe($expectedPrefix.$stub);
})->with([
    'empty' => ['', ''],
    'whitespace only' => [" \r\n\t", " \r\n\t\n"],
    'Laravel placeholder' => ["//\n", "//\n"],
    'comments without trailing newline' => ["/* App notes */\r\n// More notes", "/* App notes */\r\n// More notes\n"],
    'Unicode line separator' => ["// App notes\u{2028}/* more */", "// App notes\u{2028}/* more */\n"],
]);

it('skips files that are identical to stubs', function () {
    File::put($this->packageJsonPath, json_encode(['name' => 'test'], JSON_PRETTY_PRINT));

    $this->artisan('hotwire:install --no-interaction')->assertSuccessful();
    $this->artisan('hotwire:install --no-interaction')->assertSuccessful();

    // Files should still match stubs
    $source = $this->stubBase.DIRECTORY_SEPARATOR.'js'.DIRECTORY_SEPARATOR.'app.js';
    expect(File::get(resource_path('js/app.js')))->toBe(File::get($source));
});

it('keeps an entrypoint that already imports Hotwire without a warning or prompt', function (string $contents) {
    File::ensureDirectoryExists(resource_path('js'));
    File::put(resource_path('js/app.js'), $contents);

    foreach (['hotwire:install --no-interaction --skip-install', 'hotwire:install --skip-install'] as $command) {
        $this->artisan($command)
            ->doesntExpectOutputToContain('add this line')
            ->doesntExpectOutputToContain('Published: js/app.js')
            ->assertSuccessful();

        expect(File::get(resource_path('js/app.js')))->toBe($contents);
    }
})->with([
    'after bootstrap' => 'import "./bootstrap"; import "./hotwire";',
    'CRLF' => "// Laravel placeholder\r\nimport \"./hotwire\";\r\n",
    'without final newline' => 'import "./hotwire";',
    'single quotes without a semicolon' => "import './hotwire'\n",
    'directory index' => "import\n'./hotwire/index';\n",
    'explicit file' => 'import /* app bootstrap */ "./hotwire/index.js";',
]);

it('prompts when file differs in interactive mode and user declines', function () {
    File::put($this->packageJsonPath, json_encode(['name' => 'test'], JSON_PRETTY_PRINT));

    $this->artisan('hotwire:install --no-interaction')->assertSuccessful();

    File::put(resource_path('js/app.js'), 'import "./bootstrap";');

    $this->artisan('hotwire:install')
        ->expectsConfirmation(
            'File "js/app.js" already exists and differs. Overwrite?',
            'no',
        )
        ->expectsOutputToContain('import "./hotwire";')
        ->assertSuccessful();

    expect(File::get(resource_path('js/app.js')))->toBe('import "./bootstrap";');
});

it('overwrites when user confirms in interactive mode', function () {
    File::put($this->packageJsonPath, json_encode(['name' => 'test'], JSON_PRETTY_PRINT));

    $this->artisan('hotwire:install --no-interaction')->assertSuccessful();

    File::put(resource_path('js/app.js'), 'import "./bootstrap";');

    $this->artisan('hotwire:install')
        ->expectsConfirmation(
            'File "js/app.js" already exists and differs. Overwrite?',
            'yes',
        )
        ->assertSuccessful();

    $source = $this->stubBase.DIRECTORY_SEPARATOR.'js'.DIRECTORY_SEPARATOR.'app.js';
    expect(File::get(resource_path('js/app.js')))->toBe(File::get($source));
});

it('preserves application JavaScript and shows the manual import in non-interactive mode', function (string $contents) {
    File::put($this->packageJsonPath, json_encode(['name' => 'test'], JSON_PRETTY_PRINT));

    $this->artisan('hotwire:install --no-interaction')->assertSuccessful();

    File::put(resource_path('js/app.js'), $contents);

    $this->artisan('hotwire:install --no-interaction')
        ->expectsOutputToContain('import "./hotwire";')
        ->assertSuccessful();

    expect(File::get(resource_path('js/app.js')))->toBe($contents);
})->with([
    'existing import' => 'import "./bootstrap";',
    'code between comments' => '/* first */ window.ready = true; /* last */',
    'code after a Unicode line separator' => "// note\u{2028}window.ready = true;",
    'unterminated comment' => '/* unfinished',
    'commented import' => "import \"./bootstrap\";\n// import \"./hotwire\";\n/* import './hotwire'; */",
    'import in a string' => <<<'JS'
        const example = 'import "./hotwire";';
        JS,
    'import in a template literal' => "const example = `\nimport \"./hotwire\";\n`;",
    'different module' => 'import "./hotwire/turbo";',
]);

it('overwrites all files with --force', function () {
    File::put($this->packageJsonPath, json_encode(['name' => 'test'], JSON_PRETTY_PRINT));

    $this->artisan('hotwire:install --no-interaction')->assertSuccessful();

    File::put(resource_path('js/app.js'), 'import "./bootstrap";');

    $this->artisan('hotwire:install --force --no-interaction')
        ->assertSuccessful();

    $source = $this->stubBase.DIRECTORY_SEPARATOR.'js'.DIRECTORY_SEPARATOR.'app.js';
    expect(File::get(resource_path('js/app.js')))->toBe(File::get($source));
});

// --- Phase 3: npm dependencies ---

it('adds core npm dependencies to package.json in non-interactive mode', function () {
    File::put($this->packageJsonPath, json_encode([
        'name' => 'test',
        'devDependencies' => new stdClass,
    ], JSON_PRETTY_PRINT));

    $this->artisan('hotwire:install --core-only --no-interaction')
        ->assertSuccessful();

    $json = json_decode(File::get($this->packageJsonPath), true);

    expect($json['devDependencies'])
        ->toHaveKey('@emaia/stimulus-lazy-loader')
        ->toHaveKey('@hotwired/stimulus')
        ->toHaveKey('@hotwired/turbo')
        ->not->toHaveKey('maska')
        ->not->toHaveKey('tippy.js')
        ->not->toHaveKey('@floating-ui/dom')
        ->not->toHaveKey('maska');
});

it('reads dependency versions from the package own package.json', function () {
    File::put($this->packageJsonPath, json_encode([
        'name' => 'test',
        'devDependencies' => new stdClass,
    ], JSON_PRETTY_PRINT));

    $this->artisan('hotwire:install --no-interaction')
        ->assertSuccessful();

    $packageJson = json_decode(file_get_contents(__DIR__.'/../../package.json'), true);
    $appJson = json_decode(File::get($this->packageJsonPath), true);

    foreach (['@hotwired/stimulus', '@hotwired/turbo', '@emaia/stimulus-lazy-loader'] as $dep) {
        expect($appJson['devDependencies'][$dep])->toBe($packageJson['dependencies'][$dep]);
    }
});

it('warns once and continues scaffolding when the package manifest is missing', function () {
    File::put($this->packageJsonPath, '{"name":"test"}');
    $packageManifest = dirname(__DIR__, 2).'/package.json';
    $this->partialMock(Filesystem::class, function ($mock) use ($packageManifest) {
        $mock->shouldReceive('exists')->with($packageManifest)->once()->andReturnFalse();
    });

    $exit = Artisan::call('hotwire:install --skip-install --no-interaction');

    expect($exit)->toBe(0)
        ->and(substr_count(Artisan::output(), 'Could not read package.json from the laravel-hotwire package'))->toBe(1)
        ->and(File::exists(resource_path('js/controllers/index.js')))->toBeTrue()
        ->and(File::exists(resource_path('css/app.css')))->toBeTrue();

    $json = json_decode(File::get($this->packageJsonPath), true);
    expect($json['devDependencies'])->toHaveKey('echarts')
        ->not->toHaveKey('@emaia/stimulus-lazy-loader');
});

it('reads core dependencies once and tolerates a missing loader version', function () {
    File::put($this->packageJsonPath, '{"name":"test"}');
    $packageManifest = dirname(__DIR__, 2).'/package.json';
    $this->partialMock(Filesystem::class, function ($mock) use ($packageManifest) {
        $mock->shouldReceive('get')->with($packageManifest)->once()->andReturn(
            '{"dependencies":{"@hotwired/stimulus":"^3.2.2"}}',
        );
    });

    $this->artisan('hotwire:install --skip-install --no-interaction')->assertSuccessful();

    $json = json_decode(File::get($this->packageJsonPath), true);
    expect($json['devDependencies']['@hotwired/stimulus'])->toBe('^3.2.2')
        ->and($json['devDependencies'])->not->toHaveKey('@emaia/stimulus-lazy-loader')
        ->and(File::exists(resource_path('js/controllers/index.js')))->toBeTrue();
});

it('installs core + all catalog dependencies by default', function () {
    File::put($this->packageJsonPath, json_encode([
        'name' => 'test',
        'devDependencies' => new stdClass,
    ], JSON_PRETTY_PRINT));

    $this->artisan('hotwire:install --no-interaction')
        ->assertSuccessful();

    $json = json_decode(File::get($this->packageJsonPath), true);

    expect($json['devDependencies'])
        ->toHaveKey('@hotwired/stimulus')
        ->toHaveKey('@hotwired/turbo')
        ->toHaveKey('@emaia/stimulus-lazy-loader')
        ->toHaveKey('echarts')
        ->toHaveKey('leaflet')
        ->toHaveKey('embla-carousel')
        ->toHaveKey('@floating-ui/dom');
});

it('preserves existing dependencies in package.json', function () {
    File::put($this->packageJsonPath, json_encode([
        'name' => 'test',
        'devDependencies' => [
            'vite' => '^5.0.0',
        ],
    ], JSON_PRETTY_PRINT));

    $this->artisan('hotwire:install --no-interaction')
        ->assertSuccessful();

    $json = json_decode(File::get($this->packageJsonPath), true);

    expect($json['devDependencies']['vite'])->toBe('^5.0.0')
        ->and($json['devDependencies'])->toHaveKey('@hotwired/stimulus');
});

it('does not modify package.json when core deps already present (--core-only)', function () {
    $packageJson = json_decode(file_get_contents(__DIR__.'/../../package.json'), true);
    $coreDeps = [];
    foreach (['@emaia/stimulus-lazy-loader', '@hotwired/stimulus', '@hotwired/turbo'] as $dep) {
        $coreDeps[$dep] = $packageJson['dependencies'][$dep];
    }

    $content = json_encode([
        'name' => 'test',
        'devDependencies' => $coreDeps,
    ], JSON_PRETTY_PRINT | JSON_UNESCAPED_SLASHES)."\n";

    File::put($this->packageJsonPath, $content);

    $this->artisan('hotwire:install --core-only --no-interaction')
        ->assertSuccessful();

    expect(File::get($this->packageJsonPath))->toBe($content);
});

it('copies the configured Turbo reference verbatim on a JS-only install without running the package manager', function (string $reference) {
    $installer = fakePackageInstaller('bun');
    $packageManifest = dirname(__DIR__, 2).'/package.json';
    $this->partialMock(Filesystem::class, function ($mock) use ($packageManifest, $reference) {
        $mock->shouldReceive('get')->with($packageManifest)->andReturn(json_encode([
            'dependencies' => [
                '@emaia/stimulus-lazy-loader' => '^2.0.0',
                '@hotwired/stimulus' => '^3.2.2',
                '@hotwired/turbo' => $reference,
            ],
        ]));
    });
    File::put($this->packageJsonPath, json_encode([
        'name' => 'test',
        'devDependencies' => new stdClass,
    ], JSON_PRETTY_PRINT));

    $this->artisan('hotwire:install --only=js --skip-install --no-interaction')
        ->assertSuccessful();

    expect(json_decode(File::get($this->packageJsonPath), true)['devDependencies']['@hotwired/turbo'])->toBe($reference)
        ->and(File::get($this->packageJsonPath))->toContain('"@hotwired/turbo": "'.$reference.'"')
        ->and($installer->installed)->toBe([]);
})->with([
    'version range' => '^8.0.30',
    'release tarball' => 'https://example.test/releases/turbo-111111111111/hotwired-turbo-111111111111.tgz',
]);

it('installs the pinned Stimulus build when the app does not declare Stimulus', function () {
    File::put($this->packageJsonPath, '{"name":"test"}');

    $this->artisan('hotwire:install --only=js --core-only --skip-install --no-interaction')->assertSuccessful();

    $json = json_decode(File::get($this->packageJsonPath), true);

    expect($json['devDependencies']['@hotwired/stimulus'])
        ->toBe('https://github.com/emaia/laravel-hotwire/releases/download/stimulus-f45f6138ea0e/hotwired-stimulus-f45f6138ea0e.tgz')
        ->and($json['devDependencies'])->not->toHaveKey('@hotwired/stimulus-published');
});

it('preserves a Stimulus reference the app already declares when re-installing', function (string $section, string $reference) {
    File::put($this->packageJsonPath, json_encode(['name' => 'test', $section => ['@hotwired/stimulus' => $reference]]));

    $this->artisan('hotwire:install --only=js --core-only --skip-install --force --no-interaction')->assertSuccessful();

    $json = json_decode(File::get($this->packageJsonPath), true);
    $otherSection = $section === 'dependencies' ? 'devDependencies' : 'dependencies';

    expect($json[$section]['@hotwired/stimulus'])->toBe($reference)
        ->and($json[$otherSection] ?? [])->not->toHaveKey('@hotwired/stimulus');
})->with(['devDependencies', 'dependencies'])->with([
    'npm range' => '^3.2.2',
    'custom build' => 'https://example.test/stimulus.tgz',
    'old package build' => 'https://github.com/emaia/laravel-hotwire/releases/download/stimulus-000000000000/hotwired-stimulus-000000000000.tgz',
]);

it('preserves a Turbo reference the app already declares', function (string $section, string $reference) {
    File::put($this->packageJsonPath, json_encode([
        'name' => 'test',
        $section => ['@hotwired/turbo' => $reference],
    ], JSON_PRETTY_PRINT));

    $this->artisan('hotwire:install --core-only --skip-install --no-interaction')
        ->assertSuccessful();

    $json = json_decode(File::get($this->packageJsonPath), true);

    expect($json[$section]['@hotwired/turbo'])->toBe($reference);

    if ($section === 'dependencies') {
        expect($json['devDependencies'] ?? [])->not->toHaveKey('@hotwired/turbo');
    }
})->with(['devDependencies', 'dependencies'])->with([
    'semver' => '^8.0.13',
    'release tarball' => 'https://github.com/emaia/laravel-hotwire/releases/download/turbo-000000000000/hotwired-turbo-000000000000.tgz',
    'local file' => 'file:../turbo/hotwired-turbo-local.tgz',
    'git' => 'github:hotwired/turbo#main',
]);

it('rejects an incompatible lazy loader before installing files', function (string $section) {
    File::put($this->packageJsonPath, json_encode([
        'name' => 'test',
        $section => [
            '@emaia/stimulus-lazy-loader' => '^1.1.0',
        ],
    ], JSON_PRETTY_PRINT));

    $original = File::get($this->packageJsonPath);

    $this->artisan('hotwire:install --core-only --skip-install --no-interaction')
        ->expectsOutputToContain('Update @emaia/stimulus-lazy-loader manually')
        ->assertFailed();

    expect(File::get($this->packageJsonPath))->toBe($original)
        ->and(File::exists(resource_path('js/controllers/index.js')))->toBeFalse()
        ->and(File::exists(resource_path('css/app.css')))->toBeFalse();
})->with(['dependencies', 'devDependencies']);

it('preserves a newer compatible lazy loader constraint', function () {
    File::put($this->packageJsonPath, json_encode([
        'name' => 'test',
        'devDependencies' => [
            '@emaia/stimulus-lazy-loader' => '^2.5.0',
        ],
    ], JSON_PRETTY_PRINT));

    $this->artisan('hotwire:install --core-only --skip-install --no-interaction')
        ->assertSuccessful();

    $json = json_decode(File::get($this->packageJsonPath), true);

    expect($json['devDependencies']['@emaia/stimulus-lazy-loader'])->toBe('^2.5.0');
});

it('preserves non-semver lazy loader protocols during install', function (string $constraint) {
    File::put($this->packageJsonPath, json_encode([
        'name' => 'test',
        'devDependencies' => [
            '@emaia/stimulus-lazy-loader' => $constraint,
        ],
    ], JSON_PRETTY_PRINT));

    $this->artisan('hotwire:install --core-only --skip-install --no-interaction')
        ->assertSuccessful();

    $json = json_decode(File::get($this->packageJsonPath), true);

    expect($json['devDependencies']['@emaia/stimulus-lazy-loader'])->toBe($constraint);
})->with(['workspace:*', 'link:../loader', 'file:../loader', 'latest']);

it('warns when package.json does not exist', function () {
    if (File::exists($this->packageJsonPath)) {
        File::delete($this->packageJsonPath);
    }

    $this->artisan('hotwire:install --no-interaction')
        ->assertSuccessful();

    // Should not crash — files should still be copied
    expect(File::exists(resource_path('js/app.js')))->toBeTrue();
});

it('defers post-install verification when the application manifest is absent', function (string $flags) {
    File::delete($this->packageJsonPath);

    $exit = Artisan::call("hotwire:install {$flags} --skip-install --no-interaction");

    expect($exit)->toBe(0)
        ->and(Artisan::output())->toContain('package.json not found. Skipping npm dependency installation.')
        ->toContain('Skipping post-install verification until package.json is created')
        ->toContain('re-run hotwire:install with the same dependency selection')
        ->not->toContain('Restore a valid package.json')
        ->not->toContain('Verifying view usage matches install config')
        ->and(File::exists(resource_path('js/controllers/index.js')))->toBeTrue()
        ->and(File::exists($this->packageJsonPath))->toBeFalse();
})->with(['--core-only', '--with-deps=chart', '--core-only --fix']);

it('refuses malformed application package.json before writing scaffolding', function () {
    File::put($this->packageJsonPath, '{');

    $this->artisan('hotwire:install --skip-install --no-interaction')
        ->expectsOutputToContain('Restore a valid package.json')
        ->assertFailed();

    expect(File::get($this->packageJsonPath))->toBe('{')
        ->and(File::exists(resource_path('js/controllers/index.js')))->toBeFalse()
        ->and(File::exists(resource_path('css/app.css')))->toBeFalse();
});

it('allows a CSS-only install with malformed application package.json', function () {
    File::put($this->packageJsonPath, '{');

    $this->artisan('hotwire:install --only=css --no-interaction')->assertSuccessful();

    expect(File::get($this->packageJsonPath))->toBe('{')
        ->and(File::exists(resource_path('css/app.css')))->toBeTrue()
        ->and(File::exists(resource_path('js/controllers/index.js')))->toBeFalse();
});

it('does not resolve controller policy during a CSS-only install', function () {
    config()->set('hotwire.controllers.eager', ['missing']);

    $this->artisan('hotwire:install --only=css --no-interaction')
        ->assertSuccessful();
});

it('skips JavaScript post-install checks during CSS-only installs with dependency flags', function (string $flags) {
    $manifest = json_encode(['devDependencies' => ['@emaia/stimulus-lazy-loader' => '^1.1.0']]);
    File::put($this->packageJsonPath, $manifest);
    $loader = LoaderStub::generate(HotwireRegistry::make());
    File::ensureDirectoryExists(resource_path('js/controllers'));
    File::put(resource_path('js/controllers/index.js'), $loader);

    $exit = Artisan::call("hotwire:install --only=css {$flags} --skip-install --no-interaction");

    expect($exit)->toBe(0)
        ->and(Artisan::output())->not->toContain('Verifying view usage matches install config')
        ->not->toContain('@emaia/stimulus-lazy-loader')
        ->and(File::exists(resource_path('css/app.css')))->toBeTrue()
        ->and(File::get($this->packageJsonPath))->toBe($manifest)
        ->and(File::get(resource_path('js/controllers/index.js')))->toBe($loader);
})->with(['--core-only', '--with-deps=chart']);

it('rejects fix during CSS-only installs before writing files', function (string $flags) {
    $manifest = '{"name":"test"}';
    File::put($this->packageJsonPath, $manifest);

    $this->artisan("hotwire:install --only=css --fix {$flags} --no-interaction")
        ->expectsOutputToContain('Cannot combine --only=css with --fix. CSS-only installs do not run post-install verification.')
        ->assertFailed();

    expect(File::exists(resource_path('css/app.css')))->toBeFalse()
        ->and(File::exists(resource_path('js/controllers/index.js')))->toBeFalse()
        ->and(File::get($this->packageJsonPath))->toBe($manifest);
})->with(['', '--core-only', '--with-deps=chart']);

it('ignores ambiguous local controllers unrelated to the install policy', function () {
    File::put($this->packageJsonPath, json_encode(['name' => 'test'], JSON_PRETTY_PRINT));
    File::ensureDirectoryExists(resource_path('js/controllers/components'));
    File::put(resource_path('js/controllers/foo_controller.js'), 'export default class {}');
    File::put(resource_path('js/controllers/components/foo_controller.js'), 'export default class {}');
    File::put(base_path('ide.json'), '{"custom":"preserved"}');

    $this->artisan('hotwire:install --only=js --no-interaction')
        ->expectsOutputToContain('Laravel Idea metadata was not updated. Run hotwire:ide-json to resolve controller discovery errors.')
        ->assertSuccessful();

    expect(File::get(base_path('ide.json')))->toBe('{"custom":"preserved"}');
});

// --- Phase 4: --only filter ---

it('copies only js files with --only=js', function () {
    File::put($this->packageJsonPath, json_encode(['name' => 'test'], JSON_PRETTY_PRINT));

    $this->artisan('hotwire:install --only=js --no-interaction')
        ->assertSuccessful();

    expect(File::exists(resource_path('js/app.js')))->toBeTrue()
        ->and(File::exists(resource_path('css/app.css')))->toBeFalse();
});

it('copies only css files with --only=css', function () {
    File::put($this->packageJsonPath, json_encode(['name' => 'test'], JSON_PRETTY_PRINT));

    $this->artisan('hotwire:install --only=css --no-interaction')
        ->assertSuccessful();

    expect(File::exists(resource_path('css/app.css')))->toBeTrue()
        ->and(File::exists(resource_path('js/app.js')))->toBeFalse();
});

it('selects every available css preset', function (string $preset) {
    File::put($this->packageJsonPath, json_encode(['name' => 'test'], JSON_PRETTY_PRINT));

    $this->artisan("hotwire:install --only=css --preset={$preset} --no-interaction")
        ->assertSuccessful();

    $css = File::get(resource_path('css/app.css'));
    $import = fn (string $name): string => "@import '../../vendor/emaia/laravel-hotwire/resources/css/presets/{$name}.css';";
    preg_match_all("#^@import '../../vendor/emaia/laravel-hotwire/resources/css/presets/[^']+\\.css';$#m", $css, $active);

    expect($css)
        ->toMatch('/^'.preg_quote($import($preset), '/').'$/m')
        ->toContain('/* Presets: keep exactly one import active. */')
        ->not->toContain('Nova is the default.')
        ->and($active[0])->toBe([$import($preset)]);

    foreach ($this->app->make(CssPresetFiles::class)->names() as $available) {
        if ($available !== $preset) {
            expect($css)->toContain('/* '.$import($available).' */');
        }
    }
})->with('css presets');

it('selects synthetic official presets without depending on Nova internals', function (string $preset) {
    $this->app->instance(CssPresetFiles::class, syntheticCssPresetFiles());
    File::put($this->packageJsonPath, json_encode(['name' => 'test'], JSON_PRETTY_PRINT));

    $this->artisan("hotwire:install --only=css --preset={$preset} --no-interaction")
        ->assertSuccessful();

    $css = File::get(resource_path('css/app.css'));
    $import = fn (string $name): string => "@import '../../vendor/emaia/laravel-hotwire/resources/css/presets/{$name}.css';";
    preg_match_all("#^@import '../../vendor/emaia/laravel-hotwire/resources/css/presets/[^']+\\.css';$#m", $css, $active);

    expect($css)->toMatch('/^'.preg_quote($import($preset), '/').'$/m')
        ->and($active[0])->toBe([$import($preset)]);

    foreach ($this->app->make(CssPresetFiles::class)->names() as $available) {
        if ($available !== $preset) {
            expect($css)->toContain('/* '.$import($available).' */');
        }
    }
})->with('synthetic css presets');

it('rejects invalid css presets', function () {
    File::put($this->packageJsonPath, json_encode(['name' => 'test'], JSON_PRETTY_PRINT));

    $this->artisan('hotwire:install --only=css --preset=unknown --no-interaction')
        ->assertFailed();
});

it('rejects invalid --only value', function () {
    $this->artisan('hotwire:install --only=html --no-interaction')
        ->assertFailed();
});

it('skips npm dependencies when --only=css', function () {
    $content = json_encode(['name' => 'test', 'devDependencies' => new stdClass], JSON_PRETTY_PRINT | JSON_UNESCAPED_SLASHES)."\n";
    File::put($this->packageJsonPath, $content);

    $this->artisan('hotwire:install --only=css --no-interaction')
        ->assertSuccessful();

    expect(File::get($this->packageJsonPath))->toBe($content);
});

// --- Phase 5: Post-install instructions ---

it('shows post-install instructions with detected package manager', function () {
    fakePackageInstaller('bun');
    File::put($this->packageJsonPath, json_encode(['name' => 'test'], JSON_PRETTY_PRINT));

    $this->artisan('hotwire:install --no-interaction')
        ->expectsOutputToContain('bun install')
        ->assertSuccessful();
});

it('defaults to npm when no lock file found', function () {
    File::put($this->packageJsonPath, json_encode(['name' => 'test'], JSON_PRETTY_PRINT));

    $this->artisan('hotwire:install --no-interaction')
        ->expectsOutputToContain('npm install')
        ->assertSuccessful();
});

it('shows summary of actions taken', function () {
    File::put($this->packageJsonPath, json_encode(['name' => 'test'], JSON_PRETTY_PRINT));

    $this->artisan('hotwire:install --no-interaction')
        ->expectsOutputToContain('Hotwire installed successfully')
        ->assertSuccessful();
});

it('points users to discovery and customisation commands', function () {
    File::put($this->packageJsonPath, json_encode(['name' => 'test'], JSON_PRETTY_PRINT));

    $this->artisan('hotwire:install --no-interaction')
        ->expectsOutputToContain('hotwire:components')
        ->expectsOutputToContain('hotwire:controllers --list')
        ->expectsOutputToContain('hotwire:check')
        ->expectsOutputToContain('hotwire:controllers <name>')
        ->expectsOutputToContain('auto-load')
        ->assertSuccessful();
});

// --- Phase 6: --with-deps / --core-only ---

it('adds only specified controller dependencies with --with-deps=chart', function () {
    File::put($this->packageJsonPath, json_encode([
        'name' => 'test',
        'devDependencies' => new stdClass,
    ], JSON_PRETTY_PRINT));

    $this->artisan('hotwire:install --with-deps=chart --no-interaction')
        ->assertSuccessful();

    $json = json_decode(File::get($this->packageJsonPath), true);

    expect($json['devDependencies'])
        ->toHaveKey('@hotwired/stimulus')
        ->toHaveKey('echarts')
        ->not->toHaveKey('embla-carousel')
        ->not->toHaveKey('@floating-ui/dom')
        ->not->toHaveKey('leaflet')
        ->not->toHaveKey('maska');
});

it('accepts comma-separated controllers in --with-deps', function () {
    File::put($this->packageJsonPath, json_encode([
        'name' => 'test',
        'devDependencies' => new stdClass,
    ], JSON_PRETTY_PRINT));

    $this->artisan('hotwire:install --with-deps=chart,carousel,map,dropdown --no-interaction')
        ->assertSuccessful();

    $json = json_decode(File::get($this->packageJsonPath), true);

    expect($json['devDependencies'])
        ->toHaveKey('echarts')
        ->toHaveKey('embla-carousel')
        ->toHaveKey('@floating-ui/dom')
        ->toHaveKey('leaflet')
        ->not->toHaveKey('maska');
});

it('accepts repeated --with-deps flags', function () {
    File::put($this->packageJsonPath, json_encode([
        'name' => 'test',
        'devDependencies' => new stdClass,
    ], JSON_PRETTY_PRINT));

    $this->artisan('hotwire:install --with-deps=chart --with-deps=carousel --no-interaction')
        ->assertSuccessful();

    $json = json_decode(File::get($this->packageJsonPath), true);

    expect($json['devDependencies'])
        ->toHaveKey('echarts')
        ->toHaveKey('embla-carousel')
        ->not->toHaveKey('@floating-ui/dom')
        ->not->toHaveKey('leaflet');
});

it('installs only core deps with --core-only', function () {
    File::put($this->packageJsonPath, json_encode([
        'name' => 'test',
        'devDependencies' => new stdClass,
    ], JSON_PRETTY_PRINT));

    $this->artisan('hotwire:install --core-only --no-interaction')
        ->assertSuccessful();

    $json = json_decode(File::get($this->packageJsonPath), true);

    expect($json['devDependencies'])
        ->toHaveKey('@hotwired/stimulus')
        ->toHaveKey('@hotwired/turbo')
        ->toHaveKey('@emaia/stimulus-lazy-loader')
        ->not->toHaveKey('echarts')
        ->not->toHaveKey('@floating-ui/dom')
        ->not->toHaveKey('leaflet')
        ->not->toHaveKey('maska');
});

it('rejects --core-only combined with --with-deps', function () {
    File::put($this->packageJsonPath, json_encode(['name' => 'test'], JSON_PRETTY_PRINT));

    $this->artisan('hotwire:install --core-only --with-deps=chart --no-interaction')
        ->assertFailed();
});

it('fails with unknown controller name in --with-deps', function () {
    File::put($this->packageJsonPath, json_encode(['name' => 'test'], JSON_PRETTY_PRINT));

    $this->artisan('hotwire:install --with-deps=nonexistent --no-interaction')
        ->assertFailed();
});

// --- Phase 6b: Loader stub generation per mode ---

it('writes a loader stub with no exclusions in default mode', function () {
    File::put($this->packageJsonPath, json_encode(['name' => 'test'], JSON_PRETTY_PRINT));

    $this->artisan('hotwire:install --no-interaction')
        ->assertSuccessful();

    $stub = File::get(resource_path('js/controllers/index.js'));

    expect($stub)
        ->toStartWith('// AUTO-GENERATED')
        ->not->toContain('"!**/')
        ->toContain('"../../../vendor/emaia/laravel-hotwire/resources/js/controllers/**/*_controller.js"');
});

it('writes a loader stub with com-dep exclusions in --core-only mode', function () {
    File::put($this->packageJsonPath, json_encode(['name' => 'test'], JSON_PRETTY_PRINT));

    $this->artisan('hotwire:install --core-only --no-interaction')
        ->assertSuccessful();

    $stub = File::get(resource_path('js/controllers/index.js'));

    expect($stub)
        ->toStartWith('// AUTO-GENERATED')
        ->toContain('"!**/carousel_controller.js"')
        ->toContain('"!**/chart_controller.js"')
        ->toContain('"!**/dropdown_controller.js"')
        ->toContain('"!**/map_controller.js"')
        ->toContain('"!**/multi_select_controller.js"')
        ->not->toContain('"!**/modal_controller.js"');
});

it('writes a loader stub with only non-opted-in com-deps excluded with --with-deps', function () {
    File::put($this->packageJsonPath, json_encode(['name' => 'test'], JSON_PRETTY_PRINT));

    $this->artisan('hotwire:install --with-deps=carousel,chart --no-interaction')
        ->assertSuccessful();

    $stub = File::get(resource_path('js/controllers/index.js'));

    expect($stub)
        ->not->toContain('"!**/carousel_controller.js"')
        ->not->toContain('"!**/chart_controller.js"')
        ->toContain('"!**/dropdown_controller.js"')
        ->toContain('"!**/map_controller.js"')
        ->toContain('"!**/multi_select_controller.js"')
        ->toContain('"!**/rich_text_controller.js"');
});

it('generates configured local and package eager controllers', function () {
    config()->set('hotwire.controllers.preload', ['modal']);
    config()->set('hotwire.controllers.eager', ['reveal', 'turbo--progress']);
    File::put($this->packageJsonPath, json_encode(['name' => 'test'], JSON_PRETTY_PRINT));
    File::ensureDirectoryExists(resource_path('js/controllers'));
    File::put(resource_path('js/controllers/reveal_controller.ts'), 'export default class {}');

    $this->artisan('hotwire:install --no-interaction')
        ->assertSuccessful();

    $stub = File::get(resource_path('js/controllers/index.js'));

    expect($stub)
        ->toContain('eagerPackageControllers')
        ->toContain('eagerUserControllers')
        ->toContain('"!./reveal_controller.ts"')
        ->toContain('"!../../../vendor/emaia/laravel-hotwire/resources/js/controllers/turbo/progress_controller.js"')
        ->toContain('"preloadControllers":["modal"]');
});

it('includes a configured eager package controller and its dependencies with core-only', function () {
    config()->set('hotwire.controllers.eager', ['chart']);
    File::put($this->packageJsonPath, json_encode(['name' => 'test'], JSON_PRETTY_PRINT));

    $this->artisan('hotwire:install --core-only --skip-install --no-interaction')
        ->assertSuccessful();

    $stub = File::get(resource_path('js/controllers/index.js'));
    $packageJson = json_decode(File::get($this->packageJsonPath), true, flags: JSON_THROW_ON_ERROR);

    expect($stub)
        ->not->toContain('"!**/chart_controller.js"')
        ->toContain('eagerPackageControllers')
        ->and($packageJson['devDependencies'])->toHaveKey('echarts');
});

it('adds catalog dependencies for a canonical configured controller without including its vendor fallback', function () {
    config()->set('hotwire.controllers.eager', ['chart']);
    File::put($this->packageJsonPath, json_encode(['name' => 'test'], JSON_PRETTY_PRINT));
    File::ensureDirectoryExists(resource_path('js/controllers'));
    File::put(resource_path('js/controllers/chart_controller.js'), 'export default class {}');

    $this->artisan('hotwire:install --core-only --skip-install --no-interaction')
        ->assertSuccessful();

    $stub = File::get(resource_path('js/controllers/index.js'));
    $packageJson = json_decode(File::get($this->packageJsonPath), true, flags: JSON_THROW_ON_ERROR);

    expect($stub)
        ->toContain('"!**/chart_controller.js"')
        ->toContain('eagerUserControllers')
        ->and($packageJson['devDependencies'])->toHaveKey('echarts');
});

it('silently regenerates an existing auto-generated stub even without --force', function () {
    File::put($this->packageJsonPath, json_encode(['name' => 'test'], JSON_PRETTY_PRINT));

    // First install: default mode, no exclusions
    $this->artisan('hotwire:install --no-interaction')->assertSuccessful();

    // Second install: --core-only — must rewrite the stub silently
    $this->artisan('hotwire:install --core-only --no-interaction')
        ->doesntExpectOutputToContain('already exists')
        ->assertSuccessful();

    $stub = File::get(resource_path('js/controllers/index.js'));
    expect($stub)->toContain('"!**/chart_controller.js"');
});

it('preserves a hand-written stub (no marker) unless --force is passed', function () {
    File::put($this->packageJsonPath, json_encode(['name' => 'test'], JSON_PRETTY_PRINT));
    $targetPath = resource_path('js/controllers/index.js');
    File::ensureDirectoryExists(dirname($targetPath));
    $userContent = "// custom user file, no marker\nconsole.log('hello');\n";
    File::put($targetPath, $userContent);

    $this->artisan('hotwire:install --no-interaction')
        ->expectsOutputToContain('already exists')
        ->assertSuccessful();

    expect(File::get($targetPath))->toBe($userContent);
});

// --- Phase 6c: Auto-run hotwire:check after install ---

it('skips post-install check in default mode (no exclusions, no drift possible)', function () {
    File::put($this->packageJsonPath, json_encode(['name' => 'test'], JSON_PRETTY_PRINT));

    $this->artisan('hotwire:install --no-interaction')
        ->doesntExpectOutputToContain('Verifying view usage')
        ->assertSuccessful();
});

it('runs post-install check when --core-only is used', function () {
    File::put($this->packageJsonPath, json_encode(['name' => 'test'], JSON_PRETTY_PRINT));

    $this->artisan('hotwire:install --core-only --no-interaction')
        ->expectsOutputToContain('Verifying view usage')
        ->assertSuccessful();
});

it('runs post-install check when --with-deps is used', function () {
    File::put($this->packageJsonPath, json_encode(['name' => 'test'], JSON_PRETTY_PRINT));

    $this->artisan('hotwire:install --with-deps=modal --no-interaction')
        ->expectsOutputToContain('Verifying view usage')
        ->assertSuccessful();
});

// --- Phase 7: package manager install (default) and --skip-install opt-out ---

it('runs package manager install automatically in non-interactive mode by default', function () {
    $installer = fakePackageInstaller('bun');
    File::put($this->packageJsonPath, json_encode([
        'name' => 'test',
        'devDependencies' => new stdClass,
    ], JSON_PRETTY_PRINT));

    $this->artisan('hotwire:install --no-interaction')
        ->assertSuccessful()
        ->expectsOutputToContain('Running bun install')
        ->expectsOutputToContain('bun install completed');

    expect($installer->installed)->toBe(['bun']);
});

it('omits the "Run X install" next-steps line when install ran', function () {
    fakePackageInstaller('bun');
    File::put($this->packageJsonPath, json_encode([
        'name' => 'test',
        'devDependencies' => new stdClass,
    ], JSON_PRETTY_PRINT));

    $this->artisan('hotwire:install --no-interaction')
        ->assertSuccessful()
        ->doesntExpectOutputToContain('Run `bun install`')
        ->expectsOutputToContain('Run `bun run dev`');
});

it('skips package manager install with --skip-install', function () {
    $installer = fakePackageInstaller('bun');
    File::put($this->packageJsonPath, json_encode([
        'name' => 'test',
        'devDependencies' => new stdClass,
    ], JSON_PRETTY_PRINT));

    $this->artisan('hotwire:install --no-interaction --skip-install')
        ->assertSuccessful()
        ->doesntExpectOutputToContain('Running bun install')
        ->expectsOutputToContain('Run `bun install`');

    expect($installer->installed)->toBe([]);
});

it('prompts to run install in interactive mode (default yes)', function () {
    $installer = fakePackageInstaller('bun');
    File::put($this->packageJsonPath, json_encode([
        'name' => 'test',
        'devDependencies' => new stdClass,
    ], JSON_PRETTY_PRINT));

    $this->artisan('hotwire:install')
        ->expectsConfirmation('Run bun install now?', 'yes')
        ->expectsOutputToContain('bun install completed')
        ->assertSuccessful();

    expect($installer->installed)->toBe(['bun']);
});
