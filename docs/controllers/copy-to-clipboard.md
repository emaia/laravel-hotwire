# Copy To Clipboard

Copies text to the clipboard when a button is clicked. Temporarily replaces the button label with a success message
or updates a dedicated feedback region after copying.

For a ready-made button that copies a value and confirms it, use the [Copy Button component](../components/copy-button.md);
for one that shares a link, the [Share Button component](../components/share-button.md).

**Identifier:** `copy-to-clipboard`  
**Loaded by:** auto-loaded after `php artisan hotwire:install`; publish only to customize with
`php artisan hotwire:controllers copy-to-clipboard`.

## Requirements

- No external dependencies. Uses the browser's `navigator.clipboard` API (requires HTTPS or localhost).

## Targets

| Target     | Description                                                                                              |
|------------|----------------------------------------------------------------------------------------------------------|
| `source`   | Element whose text content or value is copied (optional with `text` or `from`)                           |
| `button`   | The trigger button (optional — needed for success feedback)                                              |
| `feedback` | Part of the button whose contents change after a copy, such as its icon (optional)                       |
| `status`   | A `role="status"` region that announces `success-message` to screen readers (optional)                   |
| `success`  | A `<template>` whose content replaces the feedback after a copy, instead of `success-content` (optional) |

## Values

| Value              | Type     | Default | Description                                                                             |
|--------------------|----------|---------|-----------------------------------------------------------------------------------------|
| `text`             | `String` | —       | Text to copy when there is no `source` target                                           |
| `from`             | `String` | —       | Selector of an element elsewhere on the page whose text, or form field value, is copied |
| `success-content`  | `String` | —       | HTML to show inside the button after a successful copy                                  |
| `success-message`  | `String` | —       | Text announced through the `status` target after a successful copy                      |
| `success-duration` | `Number` | `2000`  | Milliseconds before the button reverts to its original content                          |
| `share-title`      | `String` | —       | Title passed to the share sheet by `share`                                              |
| `share-text`       | `String` | —       | Text passed to the share sheet by `share`                                               |

Use the optional `feedback` target inside the button to replace only its contents. Without it, configured
`success-content` still replaces the contents of the `button` target. If `success-content` is omitted, the markup
stays in place.

## Actions

| Action                    | Description                                                                                                  |
|---------------------------|--------------------------------------------------------------------------------------------------------------|
| `copy-to-clipboard#copy`  | Copies the source text to the clipboard                                                                      |
| `copy-to-clipboard#share` | Opens the device's share sheet for the `text` link, or the page address; copies the link where there is none |

## Events

`copy-to-clipboard:copied` bubbles from the element that triggered `copy`. It fires after a successful write, even
without button feedback, and does not include the copied text. A failed write does not emit the event or show
success feedback.

`copy-to-clipboard:shared` bubbles from the trigger when the share sheet completes. Closing the sheet without choosing
a target fires nothing. When `share` copies the link instead, it fires `copied` and shows the same feedback as `copy`.

## Basic Usage — copy a code block

```html
<div data-controller="copy-to-clipboard">
    <pre data-copy-to-clipboard-target="source">npm install @hotwired/stimulus</pre>

    <button
        type="button"
        data-copy-to-clipboard-target="button"
        data-action="click->copy-to-clipboard#copy"
        data-copy-to-clipboard-success-content-value="Copied!"
    >
        Copy
    </button>
</div>
```

## Copy an input value

```html
<div data-controller="copy-to-clipboard">
    <input
        type="text"
        readonly
        value="https://example.com/invite/abc123"
        data-copy-to-clipboard-target="source"
    />

    <button
        type="button"
        data-copy-to-clipboard-target="button"
        data-action="click->copy-to-clipboard#copy"
        data-copy-to-clipboard-success-content-value="&#10003; Copied"
    >
        Copy link
    </button>
</div>
```

## Custom success duration

```html
<div
    data-controller="copy-to-clipboard"
    data-copy-to-clipboard-success-duration-value="3000"
>
    <code data-copy-to-clipboard-target="source">SECRET_KEY=abc123</code>

    <button
        type="button"
        data-copy-to-clipboard-target="button"
        data-action="click->copy-to-clipboard#copy"
        data-copy-to-clipboard-success-content-value='<svg ...></svg> Copied!'
    >
        <svg ...></svg> Copy
    </button>
</div>
```

## Without a button target

The copy still works and emits `copy-to-clipboard:copied`. With neither a `button` target nor a `feedback` target
inside the activating element, there is no visual feedback:

```html
<div data-controller="copy-to-clipboard">
    <span data-copy-to-clipboard-target="source">some-api-key</span>
    <a href="#" data-action="click->copy-to-clipboard#copy">Copy</a>
</div>
```

## With a timed tooltip

Show the confirmation in a tooltip and keep the button as it is: swap only its icon, so the label and keyboard focus
stay. The `status` region tells screen reader users that the copy worked, since a tooltip that appears without a focus
change is usually not read aloud.

```blade
<div
    data-controller="copy-to-clipboard"
    data-copy-to-clipboard-success-content-value="&#10003;"
    data-copy-to-clipboard-success-message-value="{{ __('Copied to clipboard') }}"
>
    <input type="text" readonly value="{{ $inviteUrl }}" aria-label="{{ __('Invitation link') }}"
        data-copy-to-clipboard-target="source">

    <hw:button
        variant="outline"
        size="icon"
        aria-label="{{ __('Copy invitation link') }}"
        tooltip="{{ __('Copied to clipboard') }}"
        tooltip-manual
        tooltip-auto-close-after="2000"
        data-copy-to-clipboard-target="button"
        data-action="copy-to-clipboard#copy copy-to-clipboard:copied->tooltip#show"
    >
        <span aria-hidden="true" data-copy-to-clipboard-target="feedback"><hw:icon name="copy" /></span>
    </hw:button>

    <span role="status" class="sr-only" data-copy-to-clipboard-target="status"></span>
</div>
```

The icon and the announcement last `success-duration` (2 s by default), and the tooltip closes 2 s after it opens.
Copying again restarts all three. Escape closes the tooltip without moving focus.
