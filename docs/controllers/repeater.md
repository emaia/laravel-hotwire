# Repeater

Adds, removes and reorders repeated groups of fields from a template. Use it through the
[Repeater component](../components/repeater.md), which renders this markup for you.

```html
<div data-controller="repeater" data-repeater-max-value="10">
    <input type="hidden" name="links" value="">

    <div data-repeater-target="list" role="list">
        <div data-repeater-target="item" data-index="0" role="listitem">
            <input name="links[0][url]" value="https://example.com">
            <button type="button" data-repeater-target="moveUp" data-action="repeater#moveUp">Up</button>
            <button type="button" data-repeater-target="moveDown" data-action="repeater#moveDown">Down</button>
            <button type="button" data-repeater-target="remove" data-action="repeater#remove">Remove</button>
        </div>
    </div>

    <template data-repeater-target="template">
        <div data-repeater-target="item" role="listitem">
            <input name="links[__INDEX__][url]">
            <button type="button" data-repeater-target="remove" data-action="repeater#remove">Remove</button>
        </div>
    </template>

    <p data-repeater-target="empty">No links yet.</p>
    <button type="button" data-repeater-target="add" data-action="repeater#add">Add link</button>
    <span data-repeater-target="status" class="sr-only" role="status"></span>
</div>
```

## Targets

| Target | Description |
| --- | --- |
| `list` | Where new items are added. Defaults to the controller element. |
| `item` | One item. `data-index` holds the key its field names use. |
| `template` | `<template>` with the markup of a new item. |
| `empty` | Hidden while the list has items. |
| `add` | Disabled once the list reaches `max`. |
| `remove` | Removes its item. Disabled while the list is at `min`. |
| `moveUp`, `moveDown` | Move their item one position. Disabled at the ends of the list. |
| `status` | Receives the announcements for screen readers. |

## Values

| Value | Default | Description |
| --- | --- | --- |
| `min` | `0` | Items that cannot be removed. |
| `max` | `0` | Most items; `0` means no limit. |
| `placeholder` | `__INDEX__` | Text in the template replaced with the new item's index. |
| `addedMessage` | `Item added.` | Announced after adding. |
| `removedMessage` | `Item removed.` | Announced after removing. |
| `movedMessage` | `Item moved to position :position of :total.` | Announced after moving. |

## Actions

| Action | Description |
| --- | --- |
| `add` | Adds an item from the template and focuses its first field. |
| `remove` | Removes the item that contains the button. |
| `moveUp`, `moveDown` | Move the item that contains the button. |

## Events

| Event | Detail | When |
| --- | --- | --- |
| `repeater:added` | `item`, `index` | An item was added. |
| `repeater:removed` | `item`, `index` | An item was removed. |
| `repeater:moved` | `item`, `index` | An item moved one position. |

Each change also fires `change` on the controller element, so form controllers such as Auto Save notice it.
