<?php

namespace Emaia\LaravelHotwire\Commands;

use Emaia\LaravelHotwire\Registry\HotwireRegistry;
use Emaia\LaravelHotwire\Support\ControllerLoadConfiguration;
use Emaia\LaravelHotwire\Support\ControllerOrigin;
use Emaia\LaravelHotwire\Support\ControllerResolver;
use Emaia\LaravelHotwire\Support\CssPresetFiles;
use Emaia\LaravelHotwire\Support\LoaderStub;
use Emaia\LaravelHotwire\Support\PackageInstaller;
use Illuminate\Console\Command;
use Illuminate\Filesystem\Filesystem;
use RuntimeException;
use Symfony\Component\Finder\Finder;

use function Laravel\Prompts\confirm;
use function Laravel\Prompts\info;
use function Laravel\Prompts\warning;

class InstallCommand extends Command
{
    public $signature = 'hotwire:install
                        {--force : Overwrite existing files}
                        {--only= : Install only "js" or "css"}
                        {--with-deps=* : Add npm deps only for these controllers (comma-separated or repeatable). Without this flag (and without --core-only), every catalog dep is added.}
                        {--core-only : Add only core npm deps (stimulus, turbo, dynamic-loader). Skip catalog deps entirely.}
                        {--preset=nova : CSS preset to import in resources/css/app.css (bloom or nova).}
                        {--skip-install : Do not run the package manager (bun/npm/pnpm/yarn) install after writing package.json. Leaves dep fetching to the caller.}
                        {--fix : Auto-apply hotwire:check --fix during post-install verification (incompatible with --only=css)}';

    public $description = 'Install Hotwire scaffolding into your Laravel application';

    private const string VITE_ALIAS_KEY = '@hotwire';

    private const string VITE_ALIAS_PATH = 'vendor/emaia/laravel-hotwire/resources/js/controllers';

    private const string JS_ENTRYPOINT_RELATIVE = 'js/app.js';

    // Line comments also end at JavaScript's Unicode line separators.
    private const string JS_COMMENT = '//[^\r\n\x{2028}\x{2029}]*+|/\*(?:[^*]++|\*(?!/))*+\*/';

    private const string JS_TRIVIA = '(?:[\t\x0B\f\r\n\x{2028}\x{2029}\x{FEFF}\p{Zs}]++|'.self::JS_COMMENT.')';

    private const string CSS_STUB_RELATIVE = 'css/app.css';

    private const string CSS_PRESET_MARKER = '/* Presets: keep exactly one import active. */';

    private const string CSS_APP_MARKER = '/* Your app CSS below: override tokens, add components, or extend a preset. */';

    private const array CORE_DEPENDENCIES = [
        '@emaia/stimulus-lazy-loader',
        '@hotwired/stimulus',
        '@hotwired/turbo',
    ];

    public function __construct(
        private readonly Filesystem $files,
        private readonly PackageInstaller $packageInstaller,
        private readonly CssPresetFiles $cssPresets,
    ) {
        parent::__construct();
    }

    public function handle(): int
    {
        $filter = $this->option('only');

        if ($filter !== null && ! in_array($filter, ['js', 'css'])) {
            warning("Invalid --only value: \"$filter\". Use 'js' or 'css'.");

            return self::FAILURE;
        }

        if ($filter === 'css' && $this->option('fix')) {
            warning('Cannot combine --only=css with --fix. CSS-only installs do not run post-install verification.');

            return self::FAILURE;
        }

        if (! $this->validateDepFlags()) {
            return self::FAILURE;
        }

        if (! $this->validatePreset()) {
            return self::FAILURE;
        }

        if ($filter !== 'css' && ! $this->validateControllerLoadPlan()) {
            return self::FAILURE;
        }

        $coreDependencies = $filter === 'css' ? [] : $this->coreDependencies();
        $loaderVersion = $coreDependencies['@emaia/stimulus-lazy-loader'] ?? null;

        if ($loaderVersion !== null) {
            try {
                $this->packageInstaller->validateDependency(
                    $this->files,
                    '@emaia/stimulus-lazy-loader',
                    $loaderVersion,
                    allowMissing: true,
                );
            } catch (RuntimeException $exception) {
                warning($exception->getMessage());

                return self::FAILURE;
            }
        }

        $stubBase = realpath(__DIR__.'/../../stubs/resources');
        $targetBase = resource_path();

        $stubFiles = $this->stubFiles($stubBase, $filter);
        $copied = $this->copyStubs($stubFiles, $stubBase, $targetBase);

        $depsAdded = 0;
        $aliasResult = null;
        if ($filter !== 'css') {
            $depsAdded = $this->addNpmDependencies($coreDependencies);
            $aliasResult = $this->packageInstaller->addViteAlias(
                $this->files,
                self::VITE_ALIAS_KEY,
                self::VITE_ALIAS_PATH,
            );

            if ($this->callSilent('hotwire:ide-json', ['--no-interaction' => true]) !== self::SUCCESS) {
                warning('Laravel Idea metadata was not updated. Run hotwire:ide-json to resolve controller discovery errors.');
            }
        }

        $this->showSummary($copied, $depsAdded, $aliasResult);

        if ($depsAdded > 0 && $this->shouldInstallDependencies()) {
            $exit = $this->installDependencies();
            $this->runPostInstallCheck();

            return $exit;
        }

        $this->runPostInstallCheck();

        return self::SUCCESS;
    }

    /**
     * Run hotwire:check after install to surface any drift between the
     * generated loader stub and the controllers actually referenced in views.
     * Skips silently when the user opted into the default mode (no exclusions
     * to worry about) since drift detection only matters for --core-only or
     * --with-deps installs.
     *
     * Inherits interactivity from this command: when install was run in a TTY,
     * check stays interactive too so its shouldFix() prompt fires directly —
     * the user doesn't have to re-run `hotwire:check --fix` manually.
     */
    private function runPostInstallCheck(): void
    {
        if ($this->option('only') === 'css'
            || (! $this->option('core-only') && $this->controllerFilter() === null)
        ) {
            return;
        }

        if (! $this->files->exists(base_path('package.json'))) {
            warning('Skipping post-install verification until package.json is created. Create the manifest, then re-run hotwire:install with the same dependency selection.');

            return;
        }

        $this->newLine();
        $this->line('Verifying view usage matches install config...');

        $args = $this->input->isInteractive() ? [] : ['--no-interaction' => true];

        if ($this->option('fix')) {
            $args['--fix'] = true;
        }

        if ($this->option('skip-install')) {
            $args['--skip-install'] = true;
        }

        $this->call('hotwire:check', $args);
    }

    private function validateDepFlags(): bool
    {
        $withDeps = $this->controllerFilter();

        if ($this->option('core-only') && $withDeps !== null) {
            warning('Cannot combine --core-only with --with-deps. Use one or the other.');

            return false;
        }

        if ($withDeps === null) {
            return true;
        }

        $registry = HotwireRegistry::make();

        foreach ($withDeps as $identifier) {
            if ($registry->controller($identifier) !== null) {
                continue;
            }

            warning("Unknown controller \"$identifier\". Run `php artisan hotwire:controllers --list` for available controllers.");

            return false;
        }

        return true;
    }

    private function validatePreset(): bool
    {
        $preset = (string) $this->option('preset');
        $available = $this->cssPresets->names();

        if (in_array($preset, $available, true)) {
            return true;
        }

        warning('Invalid --preset value: "'.$preset.'". Use one of: '.implode(', ', $available).'.');

        return false;
    }

    private function validateControllerLoadPlan(): bool
    {
        try {
            $this->loaderStubContent();

            return true;
        } catch (RuntimeException $exception) {
            warning($exception->getMessage());

            return false;
        }
    }

    /**
     * Parse --with-deps into a flat list of controller identifiers. Accepts both
     * --with-deps=foo,bar and --with-deps=foo --with-deps=bar shapes. Returns null
     * when the flag is absent (caller treats null as "install everything").
     *
     * @return string[]|null
     */
    private function controllerFilter(): ?array
    {
        $raw = $this->option('with-deps');

        if ($raw === []) {
            return null;
        }

        $ids = [];

        foreach ((array) $raw as $entry) {
            foreach (explode(',', (string) $entry) as $piece) {
                $piece = trim($piece);
                if ($piece !== '') {
                    $ids[] = $piece;
                }
            }
        }

        return $ids === [] ? null : array_values(array_unique($ids));
    }

    /** @return string[] */
    private function stubFiles(string $stubBase, ?string $filter): array
    {
        $finder = Finder::create()->files()->in($stubBase);

        $files = [];

        foreach ($finder as $file) {
            $relativePath = str_replace('\\', '/', $file->getRelativePathname());

            if ($filter !== null && ! str_starts_with($relativePath, $filter.'/')) {
                continue;
            }

            $files[] = $relativePath;
        }

        sort($files);

        return $files;
    }

    private const string LOADER_STUB_RELATIVE = 'js/controllers/index.js';

    /** @param string[] $files */
    private function copyStubs(array $files, string $stubBase, string $targetBase): int
    {
        $copied = 0;
        $loaderStubContent = in_array(self::LOADER_STUB_RELATIVE, $files, true)
            ? $this->loaderStubContent()
            : null;
        $cssStubContent = $this->cssStubContent();

        foreach ($files as $relativePath) {
            $sourceFile = $stubBase.DIRECTORY_SEPARATOR.str_replace('/', DIRECTORY_SEPARATOR, $relativePath);
            $targetFile = $targetBase.DIRECTORY_SEPARATOR.str_replace('/', DIRECTORY_SEPARATOR, $relativePath);

            $isLoaderStub = $relativePath === self::LOADER_STUB_RELATIVE;
            $isCssStub = $relativePath === self::CSS_STUB_RELATIVE;
            $isJsEntrypoint = $relativePath === self::JS_ENTRYPOINT_RELATIVE;
            $generatedContent = match (true) {
                $isLoaderStub => $loaderStubContent,
                $isCssStub => $cssStubContent,
                $isJsEntrypoint => $this->files->get($sourceFile),
                default => null,
            };

            if ($this->files->exists($targetFile)) {
                $existing = $generatedContent !== null ? $this->files->get($targetFile) : null;
                $matches = $generatedContent !== null
                    ? $existing === $generatedContent
                    : $this->files->hash($sourceFile) === $this->files->hash($targetFile);

                if ($matches) {
                    continue;
                }

                if (! $this->option('force')) {
                    if ($isJsEntrypoint && $this->importsHotwire($existing)) {
                        continue;
                    }

                    if ($isJsEntrypoint && ! is_link($targetFile) && $this->isCommentOnlyJavaScript($existing)) {
                        $separator = $existing !== '' && ! str_ends_with($existing, "\n") ? "\n" : '';
                        $generatedContent = $existing.$separator.$generatedContent;
                    } elseif ($isLoaderStub && LoaderStub::isAutoGenerated($existing)) {
                        // Previously auto-generated file: safe to silently regenerate
                        // even without --force, since the marker tells us the user
                        // didn't hand-edit it.
                    } elseif ($isJsEntrypoint) {
                        if (! $this->input->isInteractive() || ! confirm("File \"$relativePath\" already exists and differs. Overwrite?")) {
                            warning('Kept resources/js/app.js. If your entrypoint does not already load Hotwire, add this line:');
                            $this->line('  '.trim($generatedContent));

                            continue;
                        }
                    } elseif (! $this->input->isInteractive()) {
                        warning("File \"$relativePath\" already exists. Use --force to overwrite.");

                        continue;
                    } elseif (! confirm("File \"$relativePath\" already exists and differs. Overwrite?")) {
                        continue;
                    }
                }
            }

            $this->files->ensureDirectoryExists(dirname($targetFile));

            if ($generatedContent !== null) {
                $this->files->put($targetFile, $generatedContent);
            } else {
                $this->files->copy($sourceFile, $targetFile);
            }

            info("Published: $relativePath");
            $copied++;
        }

        return $copied;
    }

    private function isCommentOnlyJavaScript(string $source): bool
    {
        return preg_match('~\A'.self::JS_TRIVIA.'*+\z~u', $source) === 1;
    }

    private function importsHotwire(string $source): bool
    {
        // A commented-out import or an example string should not silence the manual wiring hint.
        $strings = <<<'REGEX'
            "(?:\\[\s\S]|[^"\\])*+"|'(?:\\[\s\S]|[^'\\])*+'|`(?:\\[\s\S]|[^`\\])*+`
            REGEX;
        $ignored = '(?:'.self::JS_COMMENT.'|'.$strings.')(*SKIP)(*F)';
        $import = '(?<![\w$.])import'.self::JS_TRIVIA.'*+(["\'])\./hotwire(?:/index(?:\.js)?)?\1';

        return preg_match('~'.$ignored.'|'.$import.'~u', $source) === 1;
    }

    private function cssStubContent(): string
    {
        $preset = (string) $this->option('preset');
        $stub = $this->files->get(__DIR__.'/../../stubs/resources/css/app.css');
        $presetBlockStart = strpos($stub, self::CSS_PRESET_MARKER);
        $appCssStart = strpos($stub, self::CSS_APP_MARKER);

        if ($presetBlockStart === false || $appCssStart === false) {
            throw new RuntimeException('The CSS install stub is missing its preset markers.');
        }

        $presetBlockStart += strlen(self::CSS_PRESET_MARKER);
        $presets = [$preset, ...array_values(array_diff($this->cssPresets->names(), [$preset]))];
        $imports = array_map(function (string $name) use ($preset): string {
            $import = "@import '../../vendor/emaia/laravel-hotwire/resources/css/presets/{$name}.css';";

            return $name === $preset ? $import : "/* {$import} */";
        }, $presets);

        return substr($stub, 0, $presetBlockStart)
            ."\n".implode("\n", $imports)."\n\n"
            .substr($stub, $appCssStart);
    }

    /**
     * Build the controllers/index.js content tailored to the install flags.
     * Default mode (no filter, no core-only) yields a stub that globs every
     * package controller — identical in effect to a copy of the bundled stub
     * plus the auto-generated marker line.
     */
    private function loaderStubContent(): string
    {
        $registry = HotwireRegistry::make();
        $configuration = ControllerLoadConfiguration::fromConfig();
        $configuredPackageControllers = $this->configuredPackageControllerIdentifiers($registry, $configuration);

        if ($this->option('core-only')) {
            return LoaderStub::generate(
                $registry,
                $configuredPackageControllers,
                $configuration->preload,
                $configuration->eager,
            );
        }

        $filter = $this->controllerFilter();

        if ($filter === null) {
            return LoaderStub::generate(
                $registry,
                preloadControllers: $configuration->preload,
                eagerControllers: $configuration->eager,
            );
        }

        // The opt-in list at the registration level should also include the
        // zero-dep controllers' identifiers — but LoaderStub already preserves
        // every zero-dep controller (only com-dep ones are exclusion-eligible).
        return LoaderStub::generate(
            $registry,
            array_values(array_unique(array_merge($filter, $configuredPackageControllers))),
            $configuration->preload,
            $configuration->eager,
        );
    }

    /** @return array<string, string> */
    private function coreDependencies(): array
    {
        $path = dirname(__DIR__, 2).'/package.json';

        if (! $this->files->exists($path)) {
            warning('Could not read package.json from the laravel-hotwire package — core dependencies (stimulus, turbo, dynamic-loader) were not added.');

            return [];
        }

        $json = json_decode($this->files->get($path), true);
        $all = $json['dependencies'] ?? [];

        return array_intersect_key($all, array_flip(self::CORE_DEPENDENCIES));
    }

    /** @return array<string, string> */
    private function catalogDependencies(?array $filter): array
    {
        $registry = HotwireRegistry::make();

        $deps = [];

        foreach ($registry->controllers() as $identifier => $controller) {
            if ($filter !== null && ! in_array($identifier, $filter, true)) {
                continue;
            }

            if (empty($controller->npm)) {
                continue;
            }

            foreach ($controller->npm as $package => $version) {
                $deps[$package] = $version;
            }
        }

        ksort($deps);

        return $deps;
    }

    /** @return string[] */
    private function configuredPackageControllerIdentifiers(
        HotwireRegistry $registry,
        ControllerLoadConfiguration $configuration,
    ): array {
        $resolver = new ControllerResolver($this->files, $registry, resource_path('js/controllers'));
        $identifiers = [];

        foreach (array_unique(array_merge($configuration->preload, $configuration->eager)) as $identifier) {
            if ($resolver->resolve($identifier)->origin === ControllerOrigin::Package) {
                $identifiers[] = $identifier;
            }
        }

        sort($identifiers);

        return $identifiers;
    }

    /** @return string[] */
    private function configuredCatalogDependencyControllerIdentifiers(
        HotwireRegistry $registry,
        ControllerLoadConfiguration $configuration,
    ): array {
        $resolver = new ControllerResolver($this->files, $registry, resource_path('js/controllers'));
        $identifiers = [];

        foreach (array_unique(array_merge($configuration->preload, $configuration->eager)) as $identifier) {
            $controller = $registry->controller($identifier);

            if ($controller === null) {
                continue;
            }

            $resolved = $resolver->resolve($identifier);
            $canonicalPath = $controller->relativeDir() === ''
                ? './'.$controller->filename()
                : './'.$controller->relativeDir().'/'.$controller->filename();

            if ($resolved->origin === ControllerOrigin::Package || $resolved->loaderPath === $canonicalPath) {
                $identifiers[] = $identifier;
            }
        }

        sort($identifiers);

        return $identifiers;
    }

    /** @param array<string, string> $coreDependencies */
    private function addNpmDependencies(array $coreDependencies): int
    {
        $packageJsonPath = base_path('package.json');

        if (! $this->files->exists($packageJsonPath)) {
            warning('package.json not found. Skipping npm dependency installation.');

            return 0;
        }

        $registry = HotwireRegistry::make();
        $configuration = ControllerLoadConfiguration::fromConfig();
        $configuredCatalogDependencies = $this->configuredCatalogDependencyControllerIdentifiers($registry, $configuration);
        $filter = $this->option('core-only')
            ? $configuredCatalogDependencies
            : $this->controllerFilter();

        if ($filter !== null) {
            $filter = array_values(array_unique(array_merge(
                $filter,
                $configuredCatalogDependencies,
            )));
        }

        $deps = array_merge($coreDependencies, $this->catalogDependencies($filter));

        return count($this->packageInstaller->addDevDependencies($this->files, $deps, updateExisting: false));
    }

    private function shouldInstallDependencies(): bool
    {
        if ($this->option('skip-install')) {
            return false;
        }

        if (! $this->input->isInteractive()) {
            return true;
        }

        $manager = $this->packageInstaller->detect($this->files);

        return confirm("Run $manager install now?", default: true);
    }

    private function installDependencies(): int
    {
        $manager = $this->packageInstaller->detect($this->files);
        $command = implode(' ', $this->packageInstaller->command($manager));

        $this->line('');
        info("Running $command...");

        $exitCode = $this->packageInstaller->install($manager, $this);

        if ($exitCode !== self::SUCCESS) {
            $this->components->error("$command failed.");

            return self::FAILURE;
        }

        info("$command completed.");

        return self::SUCCESS;
    }

    private function showSummary(int $copied, int $depsAdded, ?string $aliasResult): void
    {
        $pm = $this->packageInstaller->detect($this->files);

        $this->newLine();
        info('Hotwire installed successfully!');

        if ($copied > 0) {
            $this->line("  Files copied: $copied");
        }

        if ($depsAdded > 0) {
            $this->line("  Dependencies added: $depsAdded");
        }

        $this->reportAliasResult($aliasResult);

        $this->newLine();
        $this->line('Next steps:');

        if ($this->option('skip-install')) {
            $this->line("  1. Run `$pm install` to install dependencies");
            $this->line("  2. Run `$pm run dev` to compile assets");
        } else {
            $this->line("  1. Run `$pm run dev` to compile assets");
        }

        $this->newLine();
        $this->line('Discover what ships with Hotwire:');
        $this->line('  • `php artisan hotwire:components`         list Blade components and their controllers');
        $this->line('  • `php artisan hotwire:controllers --list` list every available Stimulus controller');
        $this->newLine();
        $this->line('Day-to-day commands:');
        $this->line('  • `php artisan hotwire:check`              verify npm packages required by your views (use --fix to add missing ones)');
        $this->line('  • `php artisan hotwire:controllers <name>` fork a controller into your app to customise it');
        $this->newLine();
        $this->line('Controllers auto-load from the vendor directory — no publish step is required unless you want to customise.');
    }

    private function reportAliasResult(?string $aliasResult): void
    {
        if ($aliasResult === null) {
            return;
        }

        $key = self::VITE_ALIAS_KEY;

        match ($aliasResult) {
            PackageInstaller::VITE_ALIAS_ADDED => $this->line("  Vite alias $key added to vite.config.js"),
            PackageInstaller::VITE_ALIAS_ALREADY_PRESENT => $this->line("  Vite alias $key already configured"),
            PackageInstaller::VITE_ALIAS_NO_CONFIG => null,
            PackageInstaller::VITE_ALIAS_PATTERN_MISMATCH => $this->printAliasSnippet(),
            default => null,
        };
    }

    private function printAliasSnippet(): void
    {
        $key = self::VITE_ALIAS_KEY;
        $path = self::VITE_ALIAS_PATH;

        $this->newLine();
        warning("Could not auto-add the $key Vite alias to your config (custom shape detected). Paste this manually inside your defineConfig({...}):");
        $this->line('');
        $this->line("    import { fileURLToPath } from 'node:url';");
        $this->line('');
        $this->line('    resolve: {');
        $this->line('        alias: {');
        $this->line("            '$key': fileURLToPath(new URL('$path', import.meta.url)),");
        $this->line('        },');
        $this->line('    },');
    }
}
