<?php

use Illuminate\Support\MessageBag;
use Illuminate\Support\ViewErrorBag;

function shareInputErrors(array $errorsByKey): void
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

// --- Plain render ---

it('keeps a stable root around text-like controls regardless of clearing', function (string $type, bool $clearable) {
    $html = (string) $this->blade('<x-hw::input name="value" :type="$type" :clearable="$clearable" />', compact('type', 'clearable'));
    $xpath = new DOMXPath(dom($html));

    expect($xpath->query('//span[@data-slot="input-wrapper"]/input[@name="value"]'))->toHaveCount(1)
        ->and($xpath->query('//span[@data-slot="input-wrapper"]'))->toHaveCount(1)
        ->and($xpath->query('//button[@data-slot="clear-input-button"]'))->toHaveCount($clearable ? 1 : 0);
})->with(['text', 'search', 'email', 'password', 'url', 'tel', 'number', 'date', 'datetime-local', 'month', 'time', 'week'])
    ->with([false, true]);

it('keeps non-textual controls unwrapped even when clearing is requested', function (string $type) {
    $html = (string) $this->blade('<x-hw::input name="value" :type="$type" clearable wrapper-class="outer" class="control" />', compact('type'));
    $xpath = new DOMXPath(dom($html));
    $input = $xpath->query('//input')->item(0);

    expect($xpath->query('//*[@data-slot="input-wrapper"]'))->toHaveCount(0)
        ->and($xpath->query('//button'))->toHaveCount(0)
        ->and($input->getAttribute('class'))->toBe('control')
        ->and($input->hasAttribute('wrapper-class'))->toBeFalse();
})->with(['hidden', 'checkbox', 'radio', 'range', 'color', 'file', 'button', 'submit', 'reset', 'image']);

it('uses default type=text', function () {
    $view = $this->blade('<x-hw::input name="email" />');

    $view->assertSee('type="text"', false);
});

it('passes through type prop', function () {
    $view = $this->blade('<x-hw::input name="email" type="email" />');

    $view->assertSee('type="email"', false);
});

it('normalizes native input types before resolving checkable behavior', function (string $type) {
    session()->put('_old_input', ['plan' => 'pro']);
    $html = (string) $this->blade('<x-hw::input name="plan" :type="$type" value="pro" mask="cpf" auto-select clearable auto-submit />', compact('type'));
    $xpath = new DOMXPath(dom($html));
    $input = $xpath->query('//input')->item(0);

    expect($input->getAttribute('type'))->toBe(strtolower($type))
        ->and($input->getAttribute('data-checkable'))->toBe('true')
        ->and($input->getAttribute('data-action'))->toBe('change->auto-submit#submit')
        ->and($input->hasAttribute('checked'))->toBeTrue()
        ->and($html)->not->toContain('input-wrapper')
        ->not->toContain('input-mask')
        ->not->toContain('auto-select')
        ->not->toContain('clear-input');

    if (strtolower($type) === 'radio') {
        expect($input->getAttribute('id'))->toBe('plan-pro');
    }
})->with(['Checkbox', 'RADIO']);

// --- Id derivation ---

it('derives id from name', function () {
    $view = $this->blade('<x-hw::input name="email" />');

    $view->assertSee('id="email"', false);
});

it('derives id from bracket notation', function () {
    $view = $this->blade('<x-hw::input name="variables[0][name]" />');

    $view->assertSee('id="variables-0-name"', false);
});

it('uses explicit id', function () {
    $view = $this->blade('<x-hw::input name="email" id="my-input" />');

    $view->assertSee('id="my-input"', false);
});

it('generates random id when name is absent', function () {
    $view = $this->blade('<x-hw::input />');

    $view->assertSee('id="hw-input-', false);
    $view->assertDontSee('name="', false);
});

// --- Value + old() ---

it('renders value prop', function () {
    $view = $this->blade('<x-hw::input name="email" value="hello" />');

    $view->assertSee('value="hello"', false);
});

it('merges value with old() input', function () {
    session()->put('_old_input', ['email' => 'old-value']);

    $view = $this->blade('<x-hw::input name="email" value="default" />');

    $view->assertSee('value="old-value"', false);
});

it('disables old() when :old=false', function () {
    session()->put('_old_input', ['email' => 'old-value']);

    $view = $this->blade('<x-hw::input name="email" value="default" :old="false" />');

    $view->assertSee('value="default"', false);
    $view->assertDontSee('value="old-value"', false);
});

it('uses old() with derived dot-notation key for array names', function () {
    session()->put('_old_input', ['variables' => [0 => ['name' => 'flashed']]]);

    $view = $this->blade('<x-hw::input name="variables[0][name]" />');

    $view->assertSee('value="flashed"', false);
});

// --- Error key + ARIA ---

it('does not invent an error reference without a field owner', function () {
    $view = $this->blade('<x-hw::input name="email" />');

    $view->assertDontSee('aria-describedby', false);
});

it('preserves an explicit standalone error reference', function () {
    $view = $this->blade('<x-hw::input name="email" aria-describedby="email-help" />');

    $view->assertSee('aria-describedby="email-help"', false);
});

it('sets aria-invalid and data-invalid when error present', function () {
    shareInputErrors(['email' => ['Required']]);

    $view = $this->blade('<x-hw::input name="email" />');

    $view->assertSee('aria-invalid="true"', false);
    $view->assertSee('data-invalid', false);
});

it('does not set aria-invalid when no errors', function () {
    $view = $this->blade('<x-hw::input name="email" />');

    $view->assertDontSee('aria-invalid="true"', false);
    $view->assertDontSee('data-invalid', false);
});

it('uses derived error key from bracket notation', function () {
    shareInputErrors(['variables.0.name' => ['Required']]);

    $view = $this->blade('<x-hw::input name="variables[0][name]" />');

    $view->assertSee('aria-invalid="true"', false);
});

it('uses explicit error key override', function () {
    shareInputErrors(['custom.path' => ['Required']]);

    $view = $this->blade('<x-hw::input name="email" error-key="custom.path" />');

    $view->assertSee('aria-invalid="true"', false);
});

it('sets aria-required when required attribute is present', function () {
    $view = $this->blade('<x-hw::input name="email" required />');

    $view->assertSee('aria-required="true"', false);
});

// --- Element controllers (no wrapper) ---

it('adds auto-select controller when auto-select prop is true', function () {
    $view = $this->blade('<x-hw::input name="email" auto-select />');

    $view->assertSee('data-controller="auto-select"', false);
});

it('adds input-mask controller when mask is given', function () {
    $view = $this->blade('<x-hw::input name="phone" mask="phone-br" />');

    $view->assertSee('data-controller="input-mask"', false);
});

it('resolves mask preset to mask string', function () {
    $view = $this->blade('<x-hw::input name="cpf" mask="cpf" />');

    $view->assertSee('data-input-mask-mask-value="###.###.###-##"', false);
});

it('escapes dynamic mask presets as HTML entities for Stimulus string values', function () {
    $view = $this->blade('<x-hw::input name="documento" mask="cpf-cnpj" />');

    $view->assertSee('[&quot;###.###.###-##&quot;, &quot;##.###.###/####-##&quot;]', false);
    $view->assertDontSee('[\\"###.###.###-##\\"', false);
});

it('passes through raw mask string when not a preset', function () {
    $view = $this->blade('<x-hw::input name="custom" mask="@@-##" />');

    $view->assertSee('data-input-mask-mask-value="@@-##"', false);
});

it('combines element controllers with a space', function () {
    $view = $this->blade('<x-hw::input name="email" auto-select mask="cpf" />');

    $view->assertSee('data-controller="auto-select input-mask"', false);
});

// --- Auto-submit ---

it('can opt into debounced auto-submit by default', function () {
    $view = $this->blade('<x-hw::input name="q" auto-submit />');

    $view->assertSee('data-action="input->auto-submit#debouncedSubmit"', false)
        ->assertDontSee(' auto-submit', false);
});

it('can set a per-input auto-submit delay', function () {
    $view = $this->blade('<x-hw::input name="q" auto-submit auto-submit-delay="600" />');

    $view->assertSee('data-action="input->auto-submit#debouncedSubmit"', false)
        ->assertSee('data-auto-submit-delay-param="600"', false)
        ->assertDontSee(' auto-submit-delay="600"', false);
});

it('submits immediately when a clearable auto-submit input is cleared', function () {
    $view = $this->blade('<x-hw::input name="search" auto-submit clearable />');

    $view->assertSee('data-action="input->auto-submit#debouncedSubmit clear-input:cleared->auto-submit#submit"', false);
});

it('can force immediate auto-submit on text inputs', function () {
    $view = $this->blade('<x-hw::input name="q" auto-submit="immediate" />');

    $view->assertSee('data-action="input->auto-submit#submit"', false);
});

it('uses change events for checkable input auto-submit', function () {
    $view = $this->blade('<x-hw::input type="checkbox" name="notify" auto-submit />');

    $view->assertSee('data-action="change->auto-submit#submit"', false);
});

// --- Wrapper: copyable ---

it('makes a copyable input readonly and keeps the field label on the input', function () {
    $html = (string) $this->blade(<<<'BLADE'
        <x-hw::field name="invite" label="Invitation">
            <x-hw::input copyable value="first" data-controller="preview" />
        </x-hw::field>
        BLADE);
    $xpath = new DOMXPath(dom($html));

    expect($xpath->query('//label[@for="invite"]'))->toHaveCount(1)
        ->and($xpath->query('//input[@id="invite" and @readonly and @data-controller="preview"]'))->toHaveCount(1)
        ->and($xpath->query('//*[@data-slot="input-wrapper"]/*[@data-slot="copy-button" and @data-controller="copy-to-clipboard"]'))->toHaveCount(1)
        ->and($xpath->query('//button[@type="button" and @aria-label="Copy" and @data-controller="tooltip"]'))->toHaveCount(1)
        ->and($html)->not->toContain('data-copy-to-clipboard-text-value');
});

it('prefers copying over clearing and accepts custom button and confirmation text', function () {
    $html = (string) $this->blade(<<<'BLADE'
        <x-hw::input type="search" clearable copyable copy-label="Copy link" :copy-labels="['copied' => 'Link copied']" />
        BLADE);

    expect($html)->toContain('aria-label="Copy link"', 'data-copy-to-clipboard-success-message-value="Link copied"')
        ->not->toContain('clear-input', 'copy-label=');
});

it('places the copy button using the direction of the input', function (string $attributes, ?string $direction) {
    $html = (string) $this->blade("<x-hw::input copyable {$attributes} />");
    $wrapper = (new DOMXPath(dom($html)))->query('//*[@data-slot="input-wrapper"]')->item(0);

    expect($wrapper->hasAttribute('dir') ? $wrapper->getAttribute('dir') : null)->toBe($direction);
})->with([
    'inherited' => ['', null],
    'explicit ltr' => ['dir="ltr"', 'ltr'],
    'explicit rtl' => ['dir="RTL"', 'rtl'],
    'telephone default' => ['type="tel"', 'ltr'],
    'telephone override' => ['type="tel" dir="rtl"', 'rtl'],
    'automatic' => ['dir="auto"', null],
    'automatic telephone' => ['type="tel" dir="auto"', null],
]);

it('ignores copyable on unwrapped inputs', function () {
    $html = (string) $this->blade('<x-hw::input type="checkbox" copyable />');

    expect($html)->not->toContain('readonly', 'copyable', 'copy-button');
});

// --- Wrapper: clearable ---

it('enhances native search inputs with clearing without opting into submission', function (string $type) {
    $html = (string) $this->blade('<x-hw::input name="q" :type="$type" />', compact('type'));
    $xpath = new DOMXPath(dom($html));

    expect($xpath->query('//input')->item(0)->getAttribute('type'))->toBe(strtolower($type))
        ->and($xpath->query('//*[@data-slot="input-wrapper"]')->item(0)->getAttribute('data-clearable'))->toBe('true')
        ->and($xpath->query('//button[@type="button"]'))->toHaveCount(1)
        ->and($html)->toContain('data-controller="clear-input"')
        ->not->toContain('auto-submit');
})->with(['search', 'SEARCH']);

it('lets search inputs opt out of custom clearing without changing their root', function () {
    $html = (string) $this->blade('<x-hw::input name="q" type="search" :clearable="false" />');
    $xpath = new DOMXPath(dom($html));

    expect($xpath->query('//*[@data-slot="input-wrapper"]/input[@type="search"]'))->toHaveCount(1)
        ->and($xpath->query('//*[@data-slot="input-wrapper"]')->item(0)->getAttribute('data-clearable'))->toBe('false')
        ->and($xpath->query('//button'))->toHaveCount(0)
        ->and($html)->not->toContain('data-controller="clear-input"');
});

it('wires search clearing to immediate auto-submit when explicitly enabled', function () {
    $view = $this->blade('<x-hw::input name="q" type="search" auto-submit />');

    $view->assertSee('data-action="input->auto-submit#debouncedSubmit clear-input:cleared->auto-submit#submit"', false);
});

it('keeps immutable state on the native input without latching it onto the clear button', function (string $attribute) {
    $html = (string) $this->blade('<x-hw::input name="q" type="search" '.$attribute.' />');
    $xpath = new DOMXPath(dom($html));
    $button = $xpath->query('//button')->item(0);

    expect($button)->not->toBeNull()
        ->and($xpath->query('//input')->item(0)->hasAttribute($attribute))->toBeTrue()
        ->and($button->hasAttribute('disabled'))->toBeFalse();
})->with(['disabled', 'readonly']);

it('keeps the clear action enabled when disabled and readonly are false', function () {
    $html = (string) $this->blade('<x-hw::input name="q" type="search" :disabled="false" :readonly="false" />');
    $button = (new DOMXPath(dom($html)))->query('//button')->item(0);

    expect($button)->not->toBeNull()
        ->and($button->hasAttribute('disabled'))->toBeFalse();
});

it('renders wrapper with clear-input controller when clearable', function () {
    $view = $this->blade('<x-hw::input name="q" clearable />');

    $view->assertSee('data-controller="clear-input"', false);
    $view->assertSee('data-clear-input-target="input"', false);
    $view->assertSee('data-clear-input-target="clearButton"', false);
});

it('renders clear button with type=button', function () {
    $view = $this->blade('<x-hw::input name="q" clearable />');

    $view->assertSee('type="button"', false);
});

function clearButtonTag(string $html): string
{
    preg_match('/<button[^>]*data-slot="clear-input-button"[^>]*>/s', $html, $match);

    return $match[0] ?? '';
}

it('renders the clear button hidden through its state attribute', function () {
    $button = clearButtonTag((string) $this->blade('<x-hw::input name="q" clearable />'));

    expect($button)->toContain('data-state="hidden"')
        ->not->toContain('class=')
        ->not->toMatch('/\shidden(\s|>)/');
});

it('keeps the search clear button out of the tab order, where Escape clears', function () {
    expect(clearButtonTag((string) $this->blade('<x-hw::input name="q" type="search" />')))->toContain('tabindex="-1"');
});

it('keeps the clear button in the tab order on types Escape does not clear', function (string $type) {
    $button = clearButtonTag((string) $this->blade("<x-hw::input name=\"q\" type=\"{$type}\" clearable />"));

    expect($button)->toContain('data-slot="clear-input-button"')
        ->not->toContain('tabindex');
})->with(['text', 'email', 'tel']);

it('overrides the clear button tab order with clear-tabbable', function (string $markup, bool $tabbable) {
    $button = clearButtonTag((string) $this->blade($markup));

    expect($button)->toContain('data-slot="clear-input-button"');
    $tabbable ? expect($button)->not->toContain('tabindex') : expect($button)->toContain('tabindex="-1"');
})->with([
    'tabbable search' => ['<x-hw::input name="q" type="search" clear-tabbable />', true],
    'pointer-only text' => ['<x-hw::input name="q" clearable :clear-tabbable="false" />', false],
]);

// --- Wrapper: combination ---

it('combines element + wrapper controllers correctly', function () {
    $view = $this->blade('<x-hw::input name="q" clearable mask="cpf" auto-select />');

    // Wrapper has clear-input
    $view->assertSee('data-controller="clear-input"', false);
    // Input has element controllers
    $view->assertSee('data-controller="auto-select input-mask"', false);
});

// --- Class merge ---

it('separates root layout classes from native control classes', function (bool $clearable) {
    $html = (string) $this->blade('<x-hw::input name="email" :clearable="$clearable" wrapper-class="flex-1 col-span-2" class="font-mono h-10" />', compact('clearable'));
    $xpath = new DOMXPath(dom($html));

    expect($xpath->query('//*[@data-slot="input-wrapper"]')->item(0)->getAttribute('class'))->toBe('flex-1 col-span-2')
        ->and($xpath->query('//input')->item(0)->getAttribute('class'))->toBe('font-mono h-10')
        ->and($xpath->query('//input')->item(0)->hasAttribute('wrapper-class'))->toBeFalse();
})->with([false, true]);

it('keeps HTML ARIA and Stimulus attributes on the native control', function () {
    $html = (string) $this->blade(<<<'BLADE'
        <x-hw::field name="q" label="Search">
            <x-hw::input id="query" required aria-label="Find products" data-controller="analytics" data-action="input->analytics#track" data-analytics-target="query" style="color: inherit" />
        </x-hw::field>
    BLADE);
    $xpath = new DOMXPath(dom($html));
    $root = $xpath->query('//*[@data-slot="input-wrapper"]')->item(0);
    $input = $xpath->query('//input')->item(0);

    foreach (['id' => 'query', 'name' => 'q', 'aria-label' => 'Find products', 'aria-describedby' => 'query-error', 'data-controller' => 'analytics', 'data-action' => 'input->analytics#track', 'data-analytics-target' => 'query', 'style' => 'color: inherit'] as $attribute => $value) {
        expect($input->getAttribute($attribute))->toBe($value)
            ->and($root->hasAttribute($attribute))->toBeFalse();
    }

    expect($input->hasAttribute('required'))->toBeTrue()
        ->and($xpath->query('//label[@for="query"]'))->toHaveCount(1);
});

// --- User data-controller merge ---

it('merges user data-controller with element controllers on input', function () {
    $view = $this->blade('<x-hw::input name="q" data-controller="foo" auto-select mask="cpf" />');

    $view->assertSee('data-controller="auto-select input-mask foo"', false);
});

it('merges user data-controller onto the input element with wrapper', function () {
    $view = $this->blade('<x-hw::input name="q" data-controller="auto-select" clearable />');

    $view->assertSee('data-controller="auto-select"', false);
});

it('passes user data-identifier-* when the controller is not internal', function () {
    $view = $this->blade('<x-hw::input name="email" data-controller="foo" data-foo-value="bar" />');

    $view->assertSee('data-foo-value="bar"', false);
});

it('filters internal data-clear-input-* regardless of user merge', function () {
    $view = $this->blade('<x-hw::input name="q" data-controller="foo" data-clear-input-target="override" clearable />');

    $view->assertSee('data-controller="foo"', false);
    $view->assertDontSee('data-clear-input-target="override"', false);
});

it('merges inline stimulus attributes with active input controllers', function () {
    $view = $this->blade('<x-hw::input name="q" auto-select mask="cpf" :stimulus="stimulus()->controller(\'analytics\')->action(\'analytics\', \'track\', \'input\')" />');

    $view->assertSee('data-controller="auto-select input-mask analytics"', false);
    $view->assertSee('data-action="input->analytics#track"', false);
});

it('filters data-input-mask-* only when mask is active', function () {
    $view = $this->blade('<x-hw::input name="phone" data-input-mask-mask-value="override" />');

    $view->assertSee('data-input-mask-mask-value="override"', false);
});

it('filters data-input-mask-* when mask is active', function () {
    $view = $this->blade('<x-hw::input name="phone" mask="cpf" data-input-mask-mask-value="override" />');

    $view->assertDontSee('data-input-mask-mask-value="override"', false);
});

// --- Checkbox / radio ---

it('checkbox renders checked attribute from :checked prop', function () {
    $view = $this->blade('<x-hw::input type="checkbox" name="notify" :checked="true" />');

    $view->assertSee('type="checkbox"', false);
    $view->assertSee('checked', false);
});

it('checkbox emits the checkable semantic state instead of text-input classes', function () {
    $view = $this->blade('<x-hw::input type="checkbox" name="notify" />');

    $view->assertSee('data-slot="input"', false);
    $view->assertSee('data-checkable="true"', false);
    $view->assertDontSee('h-9', false);
    $view->assertDontSee('w-full', false);
    $view->assertDontSee('rounded-md', false);
    $view->assertDontSee('px-3', false);
});

it('radio emits the checkable semantic state instead of text-input classes', function () {
    $view = $this->blade('<x-hw::input type="radio" name="pref" value="a" />');

    $view->assertSee('data-slot="input"', false);
    $view->assertSee('data-checkable="true"', false);
    $view->assertDontSee('h-9', false);
    $view->assertDontSee('rounded-md', false);
});

it('switch (checkbox with role=switch) falls through to the checkable defaults', function () {
    // role="switch" is preserved for AT/AX; visual styling matches the checkbox
    // branch until the dedicated Switch component lands (0.42.0).
    $view = $this->blade('<x-hw::input type="checkbox" role="switch" name="dark" />');

    $view->assertSee('role="switch"', false);
    $view->assertSee('data-checkable="true"', false);
    $view->assertDontSee('h-9', false);
});

it('text inputs emit semantic styling hooks without inline package classes', function () {
    $view = $this->blade('<x-hw::input type="text" name="title" />');

    $view->assertSee('data-slot="input"', false);
    $view->assertSee('data-checkable="false"', false);
    $view->assertDontSee('h-9', false);
    $view->assertDontSee('border-input', false);
    $view->assertDontSee('accent-primary', false);
});

it('checkbox does not render checked when :checked is false', function () {
    $view = $this->blade('<x-hw::input type="checkbox" name="notify" :checked="false" />');

    $view->assertSee('type="checkbox"', false);
    $view->assertDontSee(' checked', false);
});

it('checkbox does not run old() into value attribute', function () {
    session()->put('_old_input', ['notify' => 'on']);

    $view = $this->blade('<x-hw::input type="checkbox" name="notify" />');

    $view->assertDontSee('value="on"', false);
});

it('single checkbox restores checked state from old() after validation', function () {
    session()->put('_old_input', ['notify' => 'on']);

    $view = $this->blade('<x-hw::input type="checkbox" name="notify" />');

    $view->assertSee('checked', false);
});

it('single checkbox stays unchecked when old() has no key for it', function () {
    session()->put('_old_input', ['other' => 'x']);

    $view = $this->blade('<x-hw::input type="checkbox" name="notify" :checked="true" />');

    $view->assertDontSee(' checked', false);
});

it('array checkbox restores checked state when value is in old() array', function () {
    session()->put('_old_input', ['roles' => ['admin', 'editor']]);

    $view = $this->blade('<x-hw::input type="checkbox" name="roles[]" value="admin" />');

    $view->assertSee('value="admin"', false);
    $view->assertSee('checked', false);
});

it('array checkbox stays unchecked when value not in old() array', function () {
    session()->put('_old_input', ['roles' => ['admin']]);

    $view = $this->blade('<x-hw::input type="checkbox" name="roles[]" value="editor" :checked="true" />');

    $view->assertSee('value="editor"', false);
    $view->assertDontSee(' checked', false);
});

it('array checkbox auto-derives unique id from name and value slug', function () {
    $view = $this->blade('<x-hw::input type="checkbox" name="size[]" value="default" />');

    $view->assertSee('id="size-default"', false);
});

it('array checkbox slugs non-alpha value characters', function () {
    $view = $this->blade('<x-hw::input type="checkbox" name="tags[]" value="Hello World" />');

    $view->assertSee('id="tags-hello-world"', false);
});

it('radio auto-derives unique id from name and value slug', function () {
    $view = $this->blade('<x-hw::input type="radio" name="plan" value="pro" />');

    $view->assertSee('id="plan-pro"', false);
});

it('aria-describedby points to base error id, not the value-slugged id', function () {
    $view = $this->blade('<x-hw::field name="plan"><x-hw::input type="radio" value="pro" /></x-hw::field>');

    $view->assertSee('id="plan-pro"', false);
    $view->assertSee('aria-describedby="plan-error"', false);
});

it('explicit id wins over auto-derivation for group inputs', function () {
    $view = $this->blade('<x-hw::field name="plan"><x-hw::input type="radio" value="pro" id="custom-id" /></x-hw::field>');

    $view->assertSee('id="custom-id"', false);
    $view->assertSee('aria-describedby="custom-id-error"', false);
});

it('single checkbox with explicit value does not get value slug appended to id', function () {
    $view = $this->blade('<x-hw::input type="checkbox" name="agree" value="yes" />');

    $view->assertSee('id="agree"', false);
});

it('group input with empty-slug value falls back to base id', function () {
    $view = $this->blade('<x-hw::input type="radio" name="plan" value="!!!" />');

    $view->assertSee('id="plan"', false);
});

it('exclusive checkboxes sharing a name compare value scalar to old()', function () {
    session()->put('_old_input', ['size' => 'comfortable']);

    $defaultView = $this->blade('<x-hw::input type="checkbox" name="size" value="default" />');
    $comfortableView = $this->blade('<x-hw::input type="checkbox" name="size" value="comfortable" />');
    $compactView = $this->blade('<x-hw::input type="checkbox" name="size" value="compact" />');

    $defaultView->assertDontSee(' checked', false);
    $comfortableView->assertSee('checked', false);
    $compactView->assertDontSee(' checked', false);
});

it('array checkbox derives error key without trailing dot', function () {
    shareInputErrors(['roles' => ['Required']]);

    $view = $this->blade('<x-hw::input type="checkbox" name="roles[]" value="admin" />');

    $view->assertSee('aria-invalid="true"', false);
});

it('radio renders checked attribute from :checked prop', function () {
    $view = $this->blade('<x-hw::input type="radio" name="plan" value="pro" :checked="true" />');

    $view->assertSee('type="radio"', false);
    $view->assertSee('value="pro"', false);
    $view->assertSee('checked', false);
});

it('radio restores checked state from old() when value matches', function () {
    session()->put('_old_input', ['plan' => 'pro']);

    $view = $this->blade('<x-hw::input type="radio" name="plan" value="pro" />');

    $view->assertSee('checked', false);
});

it('radio stays unchecked when old() value does not match', function () {
    session()->put('_old_input', ['plan' => 'basic']);

    $view = $this->blade('<x-hw::input type="radio" name="plan" value="pro" :checked="true" />');

    $view->assertDontSee(' checked', false);
});

it('radio does not treat checked=false as checked', function () {
    $view = $this->blade('<x-hw::input type="radio" name="plan" value="pro" checked="false" />');

    $view->assertDontSee(' checked', false);
});

it('renders multiple radios unchecked by default', function () {
    $view = $this->blade(<<<'BLADE'
        <x-hw::field name="status" label="Status">
            <x-hw::field.label><x-hw::input type="radio" value="draft" /> Draft</x-hw::field.label>
            <x-hw::field.label><x-hw::input type="radio" value="published" /> Published</x-hw::field.label>
            <x-hw::field.label><x-hw::input type="radio" value="archived" /> Archived</x-hw::field.label>
        </x-hw::field>
    BLADE);

    $view->assertSee('name="status"', false);
    $view->assertDontSee(' checked', false);
});

it('checkable ignores :old=false and still derives checked from old()', function () {
    session()->put('_old_input', ['notify' => 'on']);

    $view = $this->blade('<x-hw::input type="checkbox" name="notify" :old="false" :checked="false" />');

    $view->assertDontSee(' checked', false);
});

// --- Checkable no-ops ---

it('does not attach input-mask controller for checkbox', function () {
    $view = $this->blade('<x-hw::input type="checkbox" name="agree" mask="cpf" />');

    $view->assertDontSee('data-controller="input-mask"', false);
    $view->assertDontSee('data-input-mask-mask-value', false);
});

it('does not attach input-mask controller for radio', function () {
    $view = $this->blade('<x-hw::input type="radio" name="plan" value="pro" mask="cpf" />');

    $view->assertDontSee('data-controller="input-mask"', false);
    $view->assertDontSee('data-input-mask-mask-value', false);
});

it('does not attach auto-select controller for checkbox', function () {
    $view = $this->blade('<x-hw::input type="checkbox" name="agree" auto-select />');

    $view->assertDontSee('data-controller="auto-select"', false);
});

it('does not attach auto-select controller for radio', function () {
    $view = $this->blade('<x-hw::input type="radio" name="plan" value="pro" auto-select />');

    $view->assertDontSee('data-controller="auto-select"', false);
});

it('does not render clearable wrapper for checkbox', function () {
    $view = $this->blade('<x-hw::input type="checkbox" name="agree" clearable />');

    $view->assertDontSee('data-controller="clear-input"', false);
    $view->assertDontSee('data-clear-input-target', false);
});

it('does not render clearable wrapper for radio', function () {
    $view = $this->blade('<x-hw::input type="radio" name="plan" value="pro" clearable />');

    $view->assertDontSee('data-controller="clear-input"', false);
    $view->assertDontSee('data-clear-input-target', false);
});

// --- Pass-through ---

it('passes through arbitrary attributes', function () {
    $view = $this->blade('<x-hw::input name="email" placeholder="you@example.com" data-test="x" />');

    $view->assertSee('placeholder="you@example.com"', false);
    $view->assertSee('data-test="x"', false);
});

it('keeps per-value ids on group inputs when the field supplies the id base', function () {
    $view = $this->blade(<<<'BLADE'
        <x-hw::field name="plan" id="plan" label="Plan">
            <x-hw::input type="radio" value="free" />
            <x-hw::input type="radio" value="pro" />
        </x-hw::field>
    BLADE);

    $html = (string) $view;

    expect($html)->toContain('id="plan-free"')
        ->toContain('id="plan-pro"')
        ->toContain('role="radiogroup"')
        ->toContain('aria-labelledby="plan-label"')
        ->and(substr_count($html, 'id="plan"'))->toBe(0);
});

it('lets an explicit input id pin a group input against the field id base', function () {
    $view = $this->blade(<<<'BLADE'
        <x-hw::field name="plan" id="plan" label="Plan">
            <x-hw::input type="radio" value="free" id="pinned" />
        </x-hw::field>
    BLADE);

    expect((string) $view)->toContain('id="pinned"')
        ->not->toContain('id="pinned-free"');
});

it('names checkbox array inputs as a set instead of emitting a dangling label for', function () {
    $view = $this->blade(<<<'BLADE'
        <x-hw::field name="roles[]" id="roles" label="Roles" :error="false">
            <x-hw::input type="checkbox" value="admin" />
            <x-hw::input type="checkbox" value="editor" />
        </x-hw::field>
    BLADE);

    $view->assertSee('aria-labelledby="roles-label"', false)
        ->assertSee('id="roles-label"', false)
        ->assertDontSee('for="roles"', false)
        ->assertSee('id="roles-admin"', false)
        ->assertSee('id="roles-editor"', false);
});
