# Copy To Clipboard

Copies text to the clipboard when a button is clicked. Temporarily replaces the button label with a success message
or updates a dedicated feedback region after copying.

**Identifier:** `copy-to-clipboard`  
**Loaded by:** auto-loaded after `php artisan hotwire:install`; publish only to customize with
`php artisan hotwire:controllers copy-to-clipboard`.

## Requirements

- No external dependencies. Uses the browser's `navigator.clipboard` API (requires HTTPS or localhost).

## Targets

| Target   | Description                                                 |
|----------|-------------------------------------------------------------|
| `source` | Element whose text content or value is copied               |
| `button` | The trigger button (optional — needed for success feedback) |

## Values

| Value              | Type     | Default | Description                                                    |
|--------------------|----------|---------|----------------------------------------------------------------|
| `success-content`  | `String` | —       | HTML to show inside the button after a successful copy         |
| `success-duration` | `Number` | `2000`  | Milliseconds before the button reverts to its original content |

Use the optional `feedback` target inside the button to replace only its contents. Without it, configured
`success-content` still replaces the contents of the `button` target. If `success-content` is omitted, the markup
stays in place.

## Actions

| Action                   | Description                             |
|--------------------------|-----------------------------------------|
| `copy-to-clipboard#copy` | Copies the source text to the clipboard |

## Events

`copy-to-clipboard:copied` bubbles from the element that triggered `copy`. It fires after a successful write, even
without button feedback, and does not include the copied text. A failed write does not emit the event or show
success feedback.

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

Put the Tooltip controller on the button. Swap only the decorative icon so the button keeps its label, keyboard focus
and tooltip template. Listen to the same success event to announce the result in a persistent live region.

```blade
<div
    data-controller="copy-to-clipboard copy-status"
    data-copy-to-clipboard-success-content-value="&#10003;"
    data-copy-status-message-value="{{ __('Copied to clipboard') }}"
    data-action="copy-to-clipboard:copied->copy-status#announce turbo:before-cache@document->copy-status#clear"
>
    <input type="text" readonly value="{{ $inviteUrl }}" aria-label="{{ __('Invitation link') }}"
        data-copy-to-clipboard-target="source">

    <button
        type="button"
        aria-label="{{ __('Copy invitation link') }}"
        data-copy-to-clipboard-target="button"
        data-controller="tooltip"
        data-tooltip-manual-value="true"
        data-tooltip-auto-close-after-value="2000"
        data-action="copy-to-clipboard#copy copy-to-clipboard:copied->tooltip#show"
    >
        <span aria-hidden="true" data-copy-to-clipboard-target="feedback">
            <hw:icon name="copy" />
        </span>
        <hw:tooltip>{{ __('Copied to clipboard') }}</hw:tooltip>
    </button>

    <span role="status" class="sr-only" data-copy-status-target="message"></span>
</div>
```

Register this application controller as `copy-status`:

```js
import { Controller } from "@hotwired/stimulus";

export default class extends Controller {
    static targets = ["message"];
    static values = { message: String };

    announce() {
        this.messageTarget.replaceChildren(this.messageValue);
    }

    clear() {
        this.messageTarget.replaceChildren();
    }
}
```

The button's icon uses `successDuration` (2 s by default), and the tooltip measures its 2 s from when it opens.
Repeated successful copies renew both. Escape dismisses the tooltip without moving focus; the icon still resets on
its own timer.
