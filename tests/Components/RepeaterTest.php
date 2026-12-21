<?php

use Emaia\LaravelHotwire\Registry\HotwireRegistry;

function repeaterXpath(string $html, array $data = []): DOMXPath
{
    return new DOMXPath(dom((string) test()->blade($html, $data)));
}

// --- Root ---

it('renders the repeater root with an empty value for the list and a status region', function () {
    $xpath = repeaterXpath('<hw:repeater name="items" :min="1" :max="50" class="space-y-4">content</hw:repeater>');
    $root = $xpath->query('//*[@data-slot="repeater"]')->item(0);
    $first = $xpath->query('//*[@data-slot="repeater"]/*')->item(0);

    expect($root->getAttribute('data-controller'))->toBe('repeater')
        ->and($root->getAttribute('class'))->toBe('space-y-4')
        ->and($root->getAttribute('data-repeater-min-value'))->toBe('1')
        ->and($root->getAttribute('data-repeater-max-value'))->toBe('50')
        ->and($root->hasAttribute('data-repeater-placeholder-value'))->toBeFalse()
        ->and($root->getAttribute('data-repeater-moved-message-value'))->toBe('Item moved to position :position of :total.')
        ->and($first->nodeName)->toBe('input')
        ->and($first->getAttribute('type'))->toBe('hidden')
        ->and($first->getAttribute('name'))->toBe('items')
        ->and($first->getAttribute('value'))->toBe('')
        ->and($xpath->query('//*[@data-slot="repeater-status" and @role="status" and @data-repeater-target="status"]')->count())->toBe(1);
});

it('omits the empty value without a name and the limits left at their defaults', function () {
    $root = repeaterXpath('<hw:repeater placeholder="__LINK__" />')->query('//*[@data-slot="repeater"]')->item(0);

    expect($root->getElementsByTagName('input')->length)->toBe(0)
        ->and($root->hasAttribute('data-repeater-min-value'))->toBeFalse()
        ->and($root->hasAttribute('data-repeater-max-value'))->toBeFalse()
        ->and($root->getAttribute('data-repeater-placeholder-value'))->toBe('__LINK__');
});

it('keeps its controller values from user attributes', function () {
    $root = repeaterXpath('<hw:repeater data-repeater-max-value="3" data-controller="sortable" />')
        ->query('//*[@data-slot="repeater"]')->item(0);

    expect($root->hasAttribute('data-repeater-max-value'))->toBeFalse()
        ->and($root->getAttribute('data-controller'))->toBe('repeater sortable');
});

it('translates the announcements and accepts overrides', function () {
    app()->setLocale('pt_BR');
    $root = repeaterXpath('<hw:repeater :labels="[\'added\' => \'Pergunta adicionada.\']" />')
        ->query('//*[@data-slot="repeater"]')->item(0);

    expect($root->getAttribute('data-repeater-added-message-value'))->toBe('Pergunta adicionada.')
        ->and($root->getAttribute('data-repeater-removed-message-value'))->toBe('Item removido.')
        ->and($root->getAttribute('data-repeater-moved-message-value'))->toBe('Item movido para a posição :position de :total.');
});

it('rejects invalid limits, placeholder and labels', function (string $html) {
    $this->blade($html);
})->with([
    'negative min' => '<hw:repeater :min="-1" />',
    'zero max' => '<hw:repeater :max="0" />',
    'max below min' => '<hw:repeater :min="3" :max="2" />',
    'blank placeholder' => '<hw:repeater placeholder=" " />',
    'non-string label' => '<hw:repeater :labels="[\'moved\' => 1]" />',
])->throws(Exception::class);

// --- Parts ---

it('renders the list, items, template and empty state', function () {
    $xpath = repeaterXpath(<<<'BLADE'
        <hw:repeater name="items">
            <hw:repeater.list class="grid gap-3">
                @foreach ($items as $index => $item)
                    <hw:repeater.item :index="$index">{{ $item }}</hw:repeater.item>
                @endforeach
            </hw:repeater.list>
            <hw:repeater.template>
                <hw:repeater.item><input name="items[__INDEX__][question]"></hw:repeater.item>
            </hw:repeater.template>
            <hw:repeater.empty :hidden="count($items) > 0">No questions yet.</hw:repeater.empty>
        </hw:repeater>
        BLADE, ['items' => [4 => 'First', 7 => 'Second']]);

    $list = $xpath->query('//*[@data-slot="repeater-list"]')->item(0);
    $items = $xpath->query('//*[@data-slot="repeater-list"]/*[@data-slot="repeater-item"]');
    $template = $xpath->query('//template[@data-repeater-target="template"]')->item(0);
    $empty = $xpath->query('//*[@data-slot="repeater-empty"]')->item(0);

    expect($list->getAttribute('role'))->toBe('list')
        ->and($list->getAttribute('data-repeater-target'))->toBe('list')
        ->and($list->getAttribute('class'))->toBe('grid gap-3')
        ->and($items->count())->toBe(2)
        ->and($items->item(0)->getAttribute('role'))->toBe('listitem')
        ->and($items->item(0)->getAttribute('data-repeater-target'))->toBe('item')
        ->and($items->item(0)->getAttribute('data-index'))->toBe('4')
        ->and($items->item(1)->getAttribute('data-index'))->toBe('7')
        ->and($template->ownerDocument->saveHTML($template))->toContain('items[__INDEX__][question]')
        ->and($empty->getAttribute('data-repeater-target'))->toBe('empty')
        ->and($empty->hasAttribute('hidden'))->toBeTrue();
});

it('renders the add button with translated default text', function () {
    app()->setLocale('pt_BR');
    $xpath = repeaterXpath('<hw:repeater><hw:repeater.add /><hw:repeater.add variant="secondary" size="sm">Add question</hw:repeater.add></hw:repeater>');
    $buttons = $xpath->query('//button[@data-repeater-target="add"]');

    expect($buttons->count())->toBe(2)
        ->and($buttons->item(0)->getAttribute('data-slot'))->toBe('button')
        ->and($buttons->item(0)->getAttribute('type'))->toBe('button')
        ->and($buttons->item(0)->getAttribute('data-variant'))->toBe('outline')
        ->and($buttons->item(0)->getAttribute('data-action'))->toBe('repeater#add')
        ->and(trim($buttons->item(0)->textContent))->toBe('Adicionar item')
        ->and($buttons->item(1)->getAttribute('data-variant'))->toBe('secondary')
        ->and($buttons->item(1)->getAttribute('data-size'))->toBe('sm')
        ->and(trim($buttons->item(1)->textContent))->toBe('Add question');
});

it('renders icon buttons to move and remove an item', function () {
    $xpath = repeaterXpath(<<<'BLADE'
        <hw:repeater>
            <hw:repeater.item :index="0">
                <hw:repeater.move direction="up" />
                <hw:repeater.move direction="down" />
                <hw:repeater.remove />
            </hw:repeater.item>
        </hw:repeater>
        BLADE);

    $up = $xpath->query('//button[@data-repeater-target="moveUp"]')->item(0);
    $down = $xpath->query('//button[@data-repeater-target="moveDown"]')->item(0);
    $remove = $xpath->query('//button[@data-repeater-target="remove"]')->item(0);

    expect($up->getAttribute('data-action'))->toBe('repeater#moveUp')
        ->and($up->getAttribute('aria-label'))->toBe('Move up')
        ->and($up->getAttribute('data-variant'))->toBe('ghost')
        ->and($up->getAttribute('data-size'))->toBe('icon-sm')
        ->and($down->getAttribute('data-action'))->toBe('repeater#moveDown')
        ->and($down->getAttribute('aria-label'))->toBe('Move down')
        ->and($remove->getAttribute('data-action'))->toBe('repeater#remove')
        ->and($remove->getAttribute('aria-label'))->toBe('Remove item')
        ->and($xpath->query('.//*[local-name()="svg"]', $remove)->count())->toBe(1);
});

it('uses visible text as the name of a text control', function () {
    $remove = repeaterXpath('<hw:repeater><hw:repeater.remove variant="destructive" label="Remove question">Remove</hw:repeater.remove></hw:repeater>')
        ->query('//button[@data-repeater-target="remove"]')->item(0);

    expect($remove->hasAttribute('aria-label'))->toBeFalse()
        ->and($remove->getAttribute('data-variant'))->toBe('destructive')
        ->and($remove->getAttribute('data-size'))->toBe('sm')
        ->and(trim($remove->textContent))->toBe('Remove');
});

it('labels icon controls with a custom name', function () {
    $remove = repeaterXpath('<hw:repeater><hw:repeater.remove label="Remove question" /></hw:repeater>')
        ->query('//button[@data-repeater-target="remove"]')->item(0);

    expect($remove->getAttribute('aria-label'))->toBe('Remove question');
});

it('keeps the repeater wiring of its buttons and adds the app actions', function (string $component, string $target, string $action) {
    $button = repeaterXpath("<hw:repeater><hw:repeater.{$component} data-action=\"click->analytics#track\" data-repeater-target=\"item\" /></hw:repeater>")
        ->query('//button')->item(0);

    expect($button->getAttribute('data-repeater-target'))->toBe($target)
        ->and(explode(' ', $button->getAttribute('data-action')))->toBe([$action, 'click->analytics#track']);
})->with([
    'add' => ['add', 'add', 'repeater#add'],
    'remove' => ['remove', 'remove', 'repeater#remove'],
    'move' => ['move direction="up"', 'moveUp', 'repeater#moveUp'],
]);

it('rejects an unknown move direction', function () {
    $this->blade('<hw:repeater><hw:repeater.move direction="left" /></hw:repeater>');
})->throws(Exception::class);

// --- Registry ---

it('registers the repeater and its controller', function () {
    $registry = HotwireRegistry::make();

    expect($registry->component('repeater')?->controllers)->toBe(['repeater'])
        ->and($registry->controller('repeater')?->source)->toBe('resources/js/controllers/repeater_controller.js');
});
