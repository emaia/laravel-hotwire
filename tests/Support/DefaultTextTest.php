<?php

use Emaia\LaravelHotwire\Support\DefaultText;
use Illuminate\Pagination\LengthAwarePaginator;
use Illuminate\Support\ViewErrorBag;

beforeEach(function () {
    view()->share('errors', new ViewErrorBag);
});

function withLocale(string $locale, Closure $callback): mixed
{
    $previous = app()->getLocale();
    app()->setLocale($locale);

    try {
        return $callback();
    } finally {
        app()->setLocale($previous);
    }
}

function translationKeys(array $lines, string $prefix = ''): array
{
    $keys = [];
    foreach ($lines as $key => $value) {
        array_push($keys, ...(is_array($value) ? translationKeys($value, "{$prefix}{$key}.") : ["{$prefix}{$key}"]));
    }

    return $keys;
}

it('ships the same keys in every bundled locale', function (string $file) {
    $english = translationKeys(require __DIR__."/../../resources/lang/en/{$file}.php");
    $portuguese = translationKeys(require __DIR__."/../../resources/lang/pt_BR/{$file}.php");

    expect($portuguese)->toEqualCanonicalizing($english);
})->with(['ui', 'validation']);

it('keeps every translated prop default equal to its English text', function () {
    $mismatches = [];
    $files = new RegexIterator(
        new RecursiveIteratorIterator(new RecursiveDirectoryIterator(__DIR__.'/../../src/Components')),
        '/\.php$/',
    );

    foreach ($files as $file) {
        $source = file_get_contents($file->getPathname());
        preg_match_all('/DefaultText::translate\(\$this->(\w+), \'([\w.]+)\'\)/', $source, $calls, PREG_SET_ORDER);
        if ($calls === []) {
            continue;
        }

        preg_match('/^namespace (.+);/m', $source, $namespace);
        $class = $namespace[1].'\\'.$file->getBasename('.php');
        $parameters = collect((new ReflectionMethod($class, '__construct'))->getParameters())->keyBy->getName();

        foreach ($calls as [, $property, $key]) {
            $default = $parameters[$property]->getDefaultValue();
            $english = DefaultText::english($key);
            if ($default !== $english) {
                $mismatches[] = "{$class}::\${$property} defaults to '{$default}', but hotwire::ui.{$key} is '{$english}'";
            }
        }
    }

    expect($mismatches)->toBe([]);
});

it('translates only the props left at their English default', function () {
    withLocale('pt_BR', function () {
        expect(DefaultText::translate('Previous', 'pagination.previous'))->toBe('Anterior')
            ->and(DefaultText::translate('Back', 'pagination.previous'))->toBe('Back')
            ->and(DefaultText::translate(null, 'pagination.previous'))->toBeNull()
            ->and(DefaultText::translate('', 'pagination.previous'))->toBe('')
            ->and(DefaultText::localized('toast.label'))->toBe('Notificações');
    });

    expect(DefaultText::localized('toast.label'))->toBeNull();
});

it('renders component defaults in the app locale', function () {
    $html = withLocale('pt_BR', fn () => (string) $this->blade(<<<'BLADE'
        <x-hw::pagination :paginator="$paginator" />
        <x-hw::pagination :paginator="$paginator" :previous-label="null" next-label="Avançar" />
        <x-hw::spinner />
        <x-hw::rich-text name="body" />
        <x-hw::modal><x-hw::modal.content>Body</x-hw::modal.content></x-hw::modal>
        <x-hw::multi-select name="tags" :options="['a' => 'A']" required />
    BLADE, ['paginator' => new LengthAwarePaginator(range(1, 10), 30, 10, 2, ['path' => '/items'])]));

    expect($html)
        ->toContain('aria-label="Paginação"')
        ->toContain('>Anterior<')
        ->toContain('>Avançar<')
        ->toContain('aria-label="Página anterior"')
        ->toContain('aria-label="Carregando"')
        ->toContain('aria-label="Negrito"')
        ->toContain('aria-label="Formatação"')
        ->toContain('aria-label="Fechar"')
        ->toContain('data-multi-select-placeholder-value="Selecione as opções"')
        ->toContain('data-multi-select-required-text-value="Selecione pelo menos uma opção."')
        ->and(substr_count($html, '>Anterior<'))->toBe(1);
});

it('lets a locale JSON file override the Sheet close label independently of the dialog name', function () {
    app('translator')->addJsonPath(__DIR__.'/../Fixtures/lang');

    $html = withLocale('pt_BR', fn () => (string) $this->blade(<<<'BLADE'
        <x-hw::sheet aria-label="Preferências">
            <x-hw::sheet.content>Body</x-hw::sheet.content>
        </x-hw::sheet>
    BLADE));

    $xpath = new DOMXPath(dom($html));
    expect($xpath->evaluate('string(//*[@role="dialog"]/@aria-label)'))->toBe('Preferências')
        ->and($xpath->evaluate('string(//button[@data-slot="sheet-close-icon"]/@aria-label)'))->toBe('Fechar painel');
});

it('lets an app label override the translated spinner label', function () {
    $html = withLocale('pt_BR', fn () => (string) $this->blade('<x-hw::spinner aria-label="Enviando" />'));

    expect($html)->toContain('aria-label="Enviando"')
        ->and(substr_count($html, 'aria-label='))->toBe(1)
        ->and(substr_count($html, 'role='))->toBe(1);
});

it('sends file upload messages only where the locale differs from English', function () {
    $english = (string) $this->blade('<x-hw::file-upload name="photo" url="/uploads" />');
    $portuguese = withLocale('pt_BR', fn () => (string) $this->blade('<x-hw::file-upload name="photos" url="/uploads" multiple />'));

    expect($english)->not->toContain('messages-value')
        ->and(html_entity_decode($portuguese))
        ->toContain('"hint":"Arraste arquivos para cá ou clique para escolher"')
        ->toContain('"removeFile":"Remover"')
        ->not->toContain('"button":"');
});

it('keeps an edited English file as the app text in every locale', function () {
    // A published file is merged over the package's, so load the package lines before adding the edited ones.
    trans('hotwire::ui.pagination.label', [], 'en');
    app('translator')->addLines([
        'ui.pagination.previous' => 'Back',
        'ui.file_upload.remove_file' => 'Delete',
    ], 'en', 'hotwire');

    expect(DefaultText::translate('Previous', 'pagination.previous'))->toBe('Back')
        ->and(DefaultText::localized('file_upload.remove_file'))->toBe('Delete')
        ->and(DefaultText::localized('file_upload.retry'))->toBeNull()
        ->and(withLocale('pt_BR', fn () => DefaultText::translate('Previous', 'pagination.previous')))->toBe('Anterior');

    $html = (string) $this->blade(
        '<x-hw::pagination :paginator="$paginator" /><x-hw::file-upload name="photo" url="/uploads" />',
        ['paginator' => new LengthAwarePaginator(range(1, 10), 30, 10, 2, ['path' => '/items'])],
    );

    expect($html)->toContain('>Back<')
        ->and(html_entity_decode($html))->toContain('"removeFile":"Delete"');
});

it('summarizes a Multi Select selection in the app locale', function () {
    $html = withLocale('pt_BR', fn () => (string) $this->blade(
        '<x-hw::multi-select name="tags" :options="[\'a\' => \'A\', \'b\' => \'B\']" :selected="[\'a\', \'b\']" />',
    ));

    $single = withLocale('pt_BR', fn () => (string) $this->blade(
        '<x-hw::multi-select name="tags" :options="[\'a\' => \'A\', \'b\' => \'B\']" :selected="[\'a\']" />',
    ));

    expect($html)->toContain('2 selecionados')
        ->toContain('data-multi-select-selected-text-value=":count selecionado|:count selecionados"')
        ->not->toContain('selected<')
        ->and($single)->toContain('1 selecionado<');
});

it('sends Carousel dot labels, the shared Alert Dialog title and the overlay return error in the app locale', function () {
    $html = withLocale('pt_BR', fn () => (string) $this->blade(<<<'BLADE'
        <x-hw::carousel><div>One</div><div>Two</div></x-hw::carousel>
        <x-hw::alert-dialog.host />
        <x-hw::overlay-return name="contact">Fields</x-hw::overlay-return>
    BLADE));

    expect($html)
        ->toContain('data-carousel-dot-slide-label-value="Ir para o slide :index"')
        ->toContain('data-carousel-dot-group-label-value="Ir para o grupo :index"')
        ->toContain('Confirmar ação')
        ->toContain('data-alert-dialog-fallback-title-value="Confirmar ação"')
        ->toContain('data-overlay-return-error="Salvo, mas o destino do retorno mudou.');
});

it('titles a single-file upload in the singular', function () {
    $html = withLocale('pt_BR', fn () => (string) $this->blade('<x-hw::file-upload name="photo" url="/uploads" />'));

    expect($html)->toContain('aria-label="Escolher arquivo"')
        ->toContain('Arraste um arquivo para cá ou clique para escolher')
        ->not->toContain('Escolher arquivos<');
});
