# Copy Button

A button that copies a value to the clipboard and confirms it: the icon turns into a check, the tooltip says "Copied",
and screen readers hear the same message. No application JavaScript is needed.

```blade
<div class="flex items-center gap-2">
    <h1>{{ $order->number }}</h1>
    <hw:copy-button :value="$order->number" label="Copy order number" size="icon-sm" />
</div>
```

Hovering or focusing the icon shows the `label`. After a click or Enter, the same tooltip reads "Copied" for two
seconds and then shows the label again, or closes if the pointer and focus have moved on.

## Copying another element

Use `from` with a selector to copy the text of an element on the page as it is shown, keeping the line breaks of
preformatted text, or the value of an `input`, `textarea` or `select`. It is read at the moment the button is used:

```blade
<pre id="install-command">composer require emaia/laravel-hotwire</pre>
<hw:copy-button from="#install-command" label="Copy command" />
```

Pass either `value` or `from`, not both.

## Button with text

Put text inside the component when the button should say what it does. The text names the button, so `label` is not
needed, and only the icon changes. The "Copied" tooltip appears after the copy, without a hover label that would repeat
the text:

```blade
<hw:copy-button :value="$order->number" variant="outline" size="sm">Copy number</hw:copy-button>
```

## Props

| Prop | Default | Description |
| --- | --- | --- |
| `value` | — | Text to copy. |
| `from` | — | Selector of the element whose text, or form field value, is copied. |
| `label` | `"Copy"` | Accessible name and hover text of an icon-only button. |
| `labels` | English messages | Override `copied`, used by the tooltip and the screen reader announcement. |
| `duration` | `2000` | Milliseconds the check icon and the "Copied" message last. |
| `variant` | `ghost` | Any [Button](button.md) variant. |
| `size` | `icon`, or `default` with text | Any [Button](button.md) size. |
| `tooltip-side`, `tooltip-align` | `top`, `center` | Where the tooltip appears. It moves to another side on its own when there is no room. |
| `stimulus` | `null` | Additional Stimulus attributes on the wrapper. |

Regular attributes such as `id` and `class` go on the wrapper around the button.

Copying again while the confirmation is showing starts its two seconds over. If the browser blocks the clipboard, nothing
changes and nothing is announced. The page must be served over HTTPS or from `localhost` for the clipboard to work.

## Tooltip position

The tooltip appears above the button, like other tooltips. In dense tables or lists, where it would cover the row above,
put it on the side:

```blade
<hw:copy-button :value="$order->number" label="Copy order number" tooltip-side="right" />
```

## Styling hooks

The button is a regular [Button](button.md) and the tooltip a regular [Tooltip](tooltip.md), so their styles apply.

- `data-slot="copy-button"`: inline wrapper around the button and the announcement.
- `data-slot="copy-button-icon"`: the icon that turns into a check.
- `data-slot="copy-button-status"`: visually hidden status region read by screen readers.
