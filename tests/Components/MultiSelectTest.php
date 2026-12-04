<?php

use Emaia\LaravelHotwire\Registry\HotwireRegistry;
use Illuminate\Support\MessageBag;
use Illuminate\Support\ViewErrorBag;

function shareMultiSelectErrors(array $errorsByKey): void
{
    $bag = new ViewErrorBag;
    $bag->put('default', new MessageBag($errorsByKey));
    view()->share('errors', $bag);
}

beforeEach(function () {
    view()->share('errors', new ViewErrorBag);
    request()->setLaravelSession($this->app['session.store']);
    session()->forget('_old_input');
});

it('renders the multi-select controller, trigger, content and native select', function () {
    $view = $this->blade('<x-hw::multi-select name="status[]" :options="[\'active\' => \'Active\', \'paused\' => \'Paused\']" />');

    $view->assertSee('data-slot="multi-select"', false);
    $view->assertSee('data-controller="multi-select"', false);
    $view->assertSee('data-slot="multi-select-native"', false);
    $view->assertSee('name="status[]"', false);
    $view->assertSee('multiple', false);
    $view->assertSee('hidden', false);
    $view->assertSee('data-slot="multi-select-trigger"', false);
    $view->assertSee('data-multi-select-target="trigger"', false);
    $view->assertSee('data-multi-select-state="closed"', false);
    $view->assertSee('data-slot="multi-select-content"', false);
    $view->assertSee('data-multi-select-target="content"', false);
    $view->assertSee('role="listbox"', false);
    $view->assertSee('aria-multiselectable="true"', false);
    $view->assertSee('data-slot="multi-select-empty"', false);
    $view->assertSee('No options found.', false);

    preg_match('/<div[^>]*data-slot="multi-select-content"[^>]*>/i', (string) $view, $content);
    expect($content[0] ?? '')
        ->toContain('data-state="closed"')
        ->toContain('data-motion="default"')
        ->toContain('hidden')
        ->toContain('inert');
});

it('renders Multi Select anatomy with semantic slots', function () {
    $html = (string) $this->blade(<<<'BLADE'
        <x-hw::multi-select
            name="status[]"
            :options="['active' => 'Active']"
            select-all
            required
        />
    BLADE);

    preg_match_all('/data-slot="(multi-select(?:-[a-z0-9]+)*)"/', $html, $matches);

    expect($matches[1])->toBe([
        'multi-select',
        'multi-select-native',
        'multi-select-trigger',
        'multi-select-value',
        'multi-select-trigger-icon',
        'multi-select-content',
        'multi-select-search',
        'multi-select-search-icon',
        'multi-select-select-all',
        'multi-select-indicator',
        'multi-select-option-text',
        'multi-select-list',
        'multi-select-option',
        'multi-select-indicator',
        'multi-select-option-text',
        'multi-select-empty',
        'multi-select-validation',
    ]);
});

it('allows custom empty text', function () {
    $view = $this->blade('<x-hw::multi-select name="status[]" empty-text="Nothing matches." :options="[\'active\' => \'Active\']" />');

    $view->assertSee('Nothing matches.', false);
    $view->assertDontSee('No options found.', false);
});

it('normalizes names for array submission', function () {
    $view = $this->blade('<x-hw::multi-select name="status" :options="[\'active\' => \'Active\']" />');

    $view->assertSee('name="status[]"', false);
    $view->assertSee('id="status"', false);
    $view->assertSee('aria-controls="status-content"', false);
    $view->assertDontSee('aria-describedby="status-error"', false);
});

it('registers its trigger instead of its internal search input with a field', function (bool $search) {
    $searchValue = $search ? 'true' : 'false';
    $html = (string) $this->blade(<<<BLADE
        <x-hw::field name="categories" label="Categories" :error="false">
            <x-hw::multi-select :search="{$searchValue}" :options="['news' => 'News']" />
        </x-hw::field>
    BLADE);

    expect($html)->toContain('for="categories"')
        ->toContain('id="categories"')
        ->not->toContain('for="categories-search"');
})->with([
    'search enabled' => true,
    'search disabled' => false,
]);

it('renders options and selected state from the selected prop', function () {
    $view = $this->blade('<x-hw::multi-select name="status[]" :options="[\'active\' => \'Active\', \'paused\' => \'Paused\']" :selected="[\'paused\']" />');

    $html = (string) $view;

    expect($html)->toContain('value="paused" selected');
    $view->assertSee('data-value="paused"', false);
    $view->assertSee('aria-selected="true"', false);
    $view->assertSee('data-selected="true"', false);
    $view->assertSee('1 selected');
});

it('merges selected values with old input', function () {
    session()->put('_old_input', ['status' => ['active']]);

    $view = $this->blade('<x-hw::multi-select name="status[]" :options="[\'active\' => \'Active\', \'paused\' => \'Paused\']" :selected="[\'paused\']" />');
    $html = (string) $view;

    expect($html)->toContain('value="active" selected')
        ->and($html)->not->toContain('value="paused" selected');
});

it('emits search, select-all, max and positioning values', function () {
    $view = $this->blade('<x-hw::multi-select name="status[]" :options="[\'active\' => \'Active\']" :max="2" select-all side="right" align="end" :side-offset="8" :align-offset="-2" strategy="fixed" :flip="false" :shift="false" />');

    $view->assertSee('data-multi-select-search-value="true"', false);
    $view->assertSee('type="search"', false);
    $view->assertSee('data-slot="input-group"', false);
    $view->assertSee('data-slot="input-group-addon"', false);
    $view->assertSee('data-slot="multi-select-search-icon"', false);
    $view->assertSee('data-slot="multi-select-search"', false);
    $view->assertSee('data-controller="clear-input"', false);
    $view->assertSee('data-clear-input-target="input"', false);
    $view->assertSee('data-clear-input-target="clearButton"', false);
    $view->assertSee('data-multi-select-select-all-value="true"', false);
    $view->assertSee('data-multi-select-max-value="2"', false);
    $view->assertSee('data-multi-select-list-all-limit-value="3"', false);
    $view->assertSee('data-multi-select-list-all-more-text-value="+:count more"', false);
    $view->assertSee('data-multi-select-sort-selected-value="false"', false);
    $view->assertSee('data-multi-select-side-value="right"', false);
    $view->assertSee('data-multi-select-align-value="end"', false);
    $view->assertSee('data-multi-select-side-offset-value="8"', false);
    $view->assertSee('data-multi-select-align-offset-value="-2"', false);
    $view->assertSee('data-multi-select-strategy-value="fixed"', false);
    $view->assertSee('data-multi-select-flip-value="false"', false);
    $view->assertSee('data-multi-select-shift-value="false"', false);
    $view->assertSee('data-slot="multi-select-select-all"', false);
    $view->assertSee('aria-pressed="false"', false);
});

it('allows overriding the search icon slot', function () {
    $view = $this->blade(<<<'BLADE'
        <x-hw::multi-select name="status[]" :options="['active' => 'Active']">
            <x-slot:searchIcon>
                <svg data-test="custom-search-icon"></svg>
            </x-slot:searchIcon>
        </x-hw::multi-select>
    BLADE);

    $view->assertSee('data-test="custom-search-icon"', false);
    $view->assertDontSee('data-slot="multi-select-search-icon"', false);
});

it('keeps the select-all action and empty state outside the listbox semantics', function () {
    $view = $this->blade('<x-hw::multi-select name="status[]" select-all :options="[\'active\' => \'Active\']" />');
    $html = (string) $view;

    preg_match('/<button[^>]*data-slot="multi-select-select-all"[^>]*>/i', $html, $selectAllMatches);

    expect($selectAllMatches[0] ?? '')
        ->toContain('aria-pressed="false"')
        ->not->toContain('role="option"')
        ->not->toContain('aria-selected');

    $dom = new DOMDocument;
    $previous = libxml_use_internal_errors(true);
    $dom->loadHTML('<?xml encoding="utf-8" ?>'.$html);
    libxml_clear_errors();
    libxml_use_internal_errors($previous);

    $xpath = new DOMXPath($dom);
    $listbox = $xpath->query('//*[@role="listbox"]')->item(0);

    expect($listbox)->not->toBeNull()
        ->and($xpath->query('.//*[@data-slot="multi-select-select-all"]', $listbox))->toHaveCount(0)
        ->and($xpath->query('.//*[@data-slot="multi-select-empty"]', $listbox))->toHaveCount(0);
});

it('caps long list-all summaries while keeping the full labels in the title', function () {
    $view = $this->blade('<x-hw::multi-select name="countries[]" list-all :options="[\'AR\' => \'Argentina\', \'AU\' => \'Australia\', \'AT\' => \'Austria\', \'BR\' => \'Brazil\']" :selected="[\'AR\', \'AU\', \'AT\', \'BR\']" />');

    $view->assertSee('Argentina, Australia, Austria, +1 more', false);
    $view->assertSee('title="Argentina, Australia, Austria, Brazil"', false);
});

it('allows customizing the list-all hidden count text', function () {
    $view = $this->blade('<x-hw::multi-select name="countries[]" list-all list-all-more-text="+:count itens" :options="[\'AR\' => \'Argentina\', \'AU\' => \'Australia\', \'AT\' => \'Austria\', \'BR\' => \'Brazil\']" :selected="[\'AR\', \'AU\', \'AT\', \'BR\']" />');

    $view->assertSee('Argentina, Australia, Austria, +1 itens', false);
    $view->assertSee('data-multi-select-list-all-more-text-value="+:count itens"', false);
});

it('can list every selected label when the list-all limit is disabled', function () {
    $view = $this->blade('<x-hw::multi-select name="countries[]" list-all :list-all-limit="0" :options="[\'AR\' => \'Argentina\', \'AU\' => \'Australia\', \'AT\' => \'Austria\', \'BR\' => \'Brazil\']" :selected="[\'AR\', \'AU\', \'AT\', \'BR\']" />');

    $view->assertSee('Argentina, Australia, Austria, Brazil', false);
    $view->assertDontSee('+1 more', false);
});

it('emits sort-selected configuration', function () {
    $view = $this->blade('<x-hw::multi-select name="status[]" :options="[\'active\' => \'Active\']" sort-selected />');

    $view->assertSee('data-multi-select-sort-selected-value="true"', false);
});

it('uses fixed positioning by default so panels can escape clipped containers', function () {
    $view = $this->blade('<x-hw::multi-select name="status[]" :options="[\'active\' => \'Active\']" />');

    $view->assertSee('data-multi-select-strategy-value="fixed"', false);
});

it('keeps the internal clearable search input out of form submission and validation', function () {
    $view = $this->blade('<x-hw::multi-select name="status[]" :options="[\'active\' => \'Active\']" required />');

    $html = (string) $view;
    preg_match('/<input[^>]*data-slot="multi-select-search"[^>]*>/i', $html, $matches);

    expect($matches[0] ?? '')
        ->toContain('type="search"')
        ->toContain('data-multi-select-target="search"')
        ->not->toContain('name=')
        ->not->toContain('required');
});

it('keeps the search clear button in the tab order because Escape closes the list instead', function () {
    $html = (string) $this->blade('<x-hw::multi-select name="status[]" :options="[\'active\' => \'Active\']" />');

    preg_match('/<button[^>]*data-slot="clear-input-button"[^>]*>/s', $html, $matches);

    expect($matches[0] ?? '')->toContain('data-clear-input-target="clearButton"')
        ->not->toContain('tabindex');
});

it('omits search and select all controls when disabled', function () {
    $view = $this->blade('<x-hw::multi-select name="status[]" :options="[\'active\' => \'Active\']" :search="false" :select-all="false" />');

    $view->assertSee('data-multi-select-search-value="false"', false);
    $view->assertSee('data-multi-select-select-all-value="false"', false);
    $view->assertDontSee('data-slot="multi-select-search"', false);
    $view->assertDontSee('data-slot="multi-select-select-all"', false);
});

it('sets invalid and required state from Laravel errors and required attribute', function () {
    shareMultiSelectErrors(['status' => ['Required']]);

    $view = $this->blade('<x-hw::multi-select name="status[]" :options="[\'active\' => \'Active\']" required />');

    $view->assertSee('aria-invalid="true"', false);
    $view->assertSee('data-invalid', false);
    $view->assertSee('data-multi-select-required-value="true"', false);
    $view->assertSee('data-slot="multi-select-validation"', false);
    $view->assertSee('required', false);
});

it('overrides content width and accepts extra content classes', function () {
    $view = $this->blade('<x-hw::multi-select name="status[]" :options="[\'active\' => \'Active\']" width="w-72" content-class="text-sm" />');

    $view->assertSee('w-72', false);
    $view->assertSee('text-sm', false);
});

it('supports disabling content motion semantically', function () {
    $view = $this->blade('<x-hw::multi-select name="status[]" motion="none" :options="[\'active\' => \'Active\']" />');

    $view->assertSee('data-motion="none"', false)
        ->assertDontSee('data-transition-', false)
        ->assertDontSee('data-open=', false);
});

it('registers multi-select in the catalog with Floating UI dependency', function () {
    $multiSelect = HotwireRegistry::make()->component('multi-select');

    expect($multiSelect->docs)->toBe('docs/components/multi-select.md')
        ->and($multiSelect->controllers)->toBe(['multi-select', 'clear-input', 'auto-submit'])
        ->and(HotwireRegistry::make()->controller('multi-select')->npm)
        ->toHaveKey('@floating-ui/dom', '^1.8.0');
});

// --- Auto-submit ---

it('wires immediate auto-submit to the native select change', function () {
    $view = $this->blade('<x-hw::multi-select name="status" :options="[\'active\' => \'Active\']" auto-submit />');

    $html = (string) $view;
    expect($html)->toMatch('/<select[^>]*data-multi-select-target="select"[^>]*data-action="change->auto-submit#submit"/s')
        ->not->toContain(' auto-submit=')
        ->not->toContain('auto-submit-delay');
});

it('does not wire auto-submit by default', function () {
    $view = $this->blade('<x-hw::multi-select name="status" :options="[\'active\' => \'Active\']" />');

    $view->assertDontSee('auto-submit', false);
});

it('can debounce multi-select auto-submit with a field delay', function () {
    $view = $this->blade('<x-hw::multi-select name="status" :options="[\'active\' => \'Active\']" auto-submit="debounced" auto-submit-delay="600" />');

    $view->assertSee('data-action="change->auto-submit#debouncedSubmit"', false)
        ->assertSee('data-auto-submit-delay-param="600"', false);
});

it('drops user auto-submit params from the root when the prop is active', function () {
    $view = $this->blade('<x-hw::multi-select name="status" :options="[\'active\' => \'Active\']" auto-submit data-auto-submit-delay-param="10" />');

    $view->assertDontSee('data-auto-submit-delay-param="10"', false);
});
