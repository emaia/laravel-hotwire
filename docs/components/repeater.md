# Repeater

A list of field groups the user can add, remove and reorder inside a form: questions in a FAQ, links in a menu,
phone numbers of a contact. The app writes the fields of one item once and the Repeater handles the rest, with
keyboard-friendly buttons, focus and screen reader announcements. No application JavaScript is needed.

```blade
<hw:form method="put" :action="route('faq.update')">
    <hw:repeater name="questions" :max="50">
        <hw:repeater.list class="grid gap-3">
            @foreach ($questions as $index => $question)
                <hw:repeater.item :index="$index">
                    @include('faq._question')
                </hw:repeater.item>
            @endforeach
        </hw:repeater.list>

        <hw:repeater.template>
            <hw:repeater.item>
                @include('faq._question', ['index' => '__INDEX__', 'question' => []])
            </hw:repeater.item>
        </hw:repeater.template>

        <hw:repeater.empty :hidden="count($questions) > 0">The FAQ page is hidden while it has no questions.</hw:repeater.empty>
        <hw:repeater.add>Add question</hw:repeater.add>
    </hw:repeater>

    <hw:button type="submit">Save</hw:button>
</hw:form>
```

The partial holds the fields of one item and its buttons. Its field names use the item's index:

```blade
{{-- faq/_question.blade.php --}}
<div class="flex items-start gap-2">
    <div class="grid flex-1 gap-3">
        <hw:field :name="'questions['.$index.'][question]'" label="Question">
            <hw:input :value="$question['question'] ?? null" />
        </hw:field>
        <hw:field :name="'questions['.$index.'][answer]'" label="Answer">
            <hw:textarea :value="$question['answer'] ?? null" />
        </hw:field>
    </div>

    <hw:repeater.move direction="up" />
    <hw:repeater.move direction="down" />
    <hw:repeater.remove label="Remove question" />
</div>
```

Adding an item copies the template, gives it an index no other item has used, and puts the cursor in its first field.
The move buttons are disabled at the ends of the list, and the add button once `max` items are on screen.

## Saving the list

Items keep their index when they move, so validation errors and `old()` stay with the fields they belong to. The
browser sends the items in the order they appear on screen. Use the values in that order and ignore the keys:

```php
$data = $request->validate([
    'questions' => ['nullable', 'array', 'max:50'],
    'questions.*.question' => ['required', 'string', 'max:255'],
    'questions.*.answer' => ['required', 'string'],
]);

$faq->questions()->delete();

foreach (array_values($data['questions'] ?? []) as $position => $question) {
    $faq->questions()->create([...$question, 'position' => $position]);
}
```

With `name`, the list is sent even after every item was removed, so the request carries an empty `questions` instead
of leaving the field out. Without it, a form with no items sends nothing for the list.

After a failed validation, render the items from `old()` with the same keys, so each error appears under its field:

```blade
@foreach (old('questions', $faq->questions->toArray()) as $index => $question)
    <hw:repeater.item :index="$index">@include('faq._question')</hw:repeater.item>
@endforeach
```

## Limits

`min` keeps that many items: the remove buttons are disabled when the list reaches it. `max` disables the add button
once the list is full. Validate the same limits on the server.

```blade
<hw:repeater name="phones" :min="1" :max="3">
```

## Nested repeaters

A Repeater inside an item works on its own items and buttons. Give it a different `placeholder`, so adding an outer
item replaces only the outer index:

```blade
<hw:repeater name="sections">
    {{-- … --}}
    <hw:repeater.template>
        <hw:repeater.item>
            <hw:input name="sections[__INDEX__][title]" />

            <hw:repeater placeholder="__LINK__">
                <hw:repeater.list />
                <hw:repeater.template>
                    <hw:repeater.item>
                        <hw:input name="sections[__INDEX__][links][__LINK__][url]" />
                        <hw:repeater.remove />
                    </hw:repeater.item>
                </hw:repeater.template>
                <hw:repeater.add>Add link</hw:repeater.add>
            </hw:repeater>
        </hw:repeater.item>
    </hw:repeater.template>
</hw:repeater>
```

## With other form features

Adding, removing or moving an item counts as a change of the form. [Auto Save](../controllers/auto-save.md) saves it,
and [Unsaved Changes](../controllers/unsaved-changes.md) warns before leaving the page while the items differ from the
ones the server rendered last, including after a save answered with a morph, a Frame or a Stream.

## Props

### `hw:repeater`

| Prop | Default | Description |
| --- | --- | --- |
| `name` | — | Field name of the list, sent empty when every item was removed. |
| `min` | `0` | Items that cannot be removed. |
| `max` | — | Most items the user can add. |
| `placeholder` | `__INDEX__` | Text in the template replaced with the new item's index. |
| `labels` | English messages | Override `added`, `removed` and `moved`, read to screen readers. `moved` accepts `:position` and `:total`. |
| `stimulus` | `null` | Additional Stimulus attributes on the root. |

### Parts

| Component | Description |
| --- | --- |
| `hw:repeater.list` | Where items are listed and new items are added. Without it, new items go at the end of the Repeater. |
| `hw:repeater.item` | One item. Pass `index`, the key its field names use. |
| `hw:repeater.template` | The item to copy, with `__INDEX__`, or the `placeholder`, in place of the index. |
| `hw:repeater.empty` | Shown while the list has no items. Pass `hidden` when rendering a list with items. |
| `hw:repeater.add` | Adds an item. Takes `variant` (`outline`) and `size` like a [Button](button.md); the text defaults to "Add item". |
| `hw:repeater.move` | Moves its item one position. Requires `direction`: `up` or `down`. |
| `hw:repeater.remove` | Removes its item. |

`hw:repeater.move` and `hw:repeater.remove` are icon buttons named by `label`, which defaults to "Move up", "Move down"
or "Remove item". Put text inside them for a text button. Both take `variant` (`ghost`) and `size` like a
[Button](button.md).

## Events

| Event | Detail | When |
| --- | --- | --- |
| `repeater:added` | `item`, `index` | An item was added. |
| `repeater:removed` | `item`, `index` | An item was removed. |
| `repeater:moved` | `item`, `index` | An item moved one position. |

```blade
<hw:repeater name="questions" data-action="repeater:added->faq-preview#refresh">
```

## Styling hooks

The buttons are regular [Buttons](button.md), so their styles apply.

- `data-slot="repeater"`: the root.
- `data-slot="repeater-list"`: the list of items.
- `data-slot="repeater-item"`: one item.
- `data-slot="repeater-empty"`: the empty state.
- `data-slot="repeater-status"`: visually hidden region read by screen readers.
