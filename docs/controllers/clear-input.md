# Clear Input

Adds an "X" button to clear an input value. The button appears automatically when the field has a value and hides when it is empty.

**Identifier:** `clear-input`
**Loaded by:** auto-loaded after `php artisan hotwire:install`; publish only to customize with `php artisan hotwire:controllers clear-input`.

For Blade usage, prefer [`<hw:input type="search">`](../components/input.md#search), which activates this controller by
default, or `<hw:input clearable>` for another text-like type. The component's root is stable with or without clearing.

## Requirements

- No external dependencies.

## Basic Usage

```html
<div data-controller="clear-input" class="relative">
    <input
        type="text"
        name="search"
        data-clear-input-target="input"
        class="pr-8"
    />
    <button
        type="button"
        data-clear-input-target="clearButton"
        class="clear-input-button absolute right-2 top-1/2 -translate-y-1/2"
        tabindex="-1"
        aria-label="Clear"
        data-state="hidden"
    >
        &times;
    </button>
</div>
```

The button starts with `data-state="hidden"` and appears when the input has a value and is focused or hovered; the
controller keeps `data-state` at `hidden` or `visible`.
Like the native search cancel button, it stays out of the tab order (`tabindex="-1"`): pointer users click it, and
keyboard users clear a search with Escape. Escape clears only `type="search"` inputs, so drop the `tabindex` on any other
type to keep the button reachable with Tab.

## With Auto Submit On Clear

```html
<form data-controller="auto-submit">
    <div data-controller="clear-input" class="relative">
        <input
            type="search"
            name="q"
            data-clear-input-target="input"
            data-action="clear-input:cleared->auto-submit#submit input->auto-submit#debouncedSubmit"
            class="pr-8"
        />
        <button
            type="button"
            data-clear-input-target="clearButton"
            class="clear-input-button absolute right-2 top-1/2 -translate-y-1/2"
            tabindex="-1"
            aria-label="Clear"
            data-state="hidden"
        >
            &times;
        </button>
    </div>
</form>
```

When the user clicks "X", the controller dispatches native `input` first and then `clear-input:cleared`. The `clear-input:cleared` event triggers the form submit automatically. It uses `submit` so the cleared results show instantly, and because `submit` cancels a debounce still pending from typing, the clear produces a single request while typing stays debounced via `debouncedSubmit`.

## With A Pre-Filled Value

If the input already has a value when the page loads, the button appears immediately:

```html
<div data-controller="clear-input" class="relative">
    <input
        type="text"
        name="q"
        value="{{ request('q') }}"
        data-clear-input-target="input"
        class="pr-8"
    />
    <button
        type="button"
        data-clear-input-target="clearButton"
        class="clear-input-button absolute right-2 top-1/2 -translate-y-1/2"
        tabindex="-1"
        aria-label="Clear"
        data-state="hidden"
    >
        &times;
    </button>
</div>
```

## Required CSS

The package foundation supplies the visibility rule. Mark the adjacent button with either the package slot or the
Stimulus target; the controller sets `data-clear-input-filled` on the input while it has a value:

```css
:is([data-slot="clear-input-button"], [data-clear-input-target~="clearButton"])[data-state="hidden"] {
    display: none !important;
}

[data-clear-input-filled]:focus + :is([data-slot="clear-input-button"], [data-clear-input-target~="clearButton"]),
[data-clear-input-filled]:hover + :is([data-slot="clear-input-button"], [data-clear-input-target~="clearButton"]),
[data-clear-input-filled] + :is([data-slot="clear-input-button"], [data-clear-input-target~="clearButton"]):hover {
    display: var(--clear-input-button-display, revert) !important;
}
```

The first rule hides the button even when a preset gives it a `display` of its own. The state is not the native
`hidden` attribute because Tailwind's preflight hides `[hidden]` with an important rule no component rule can override.

Set `--clear-input-button-display` when the visible button needs a specific display mode. The Nova preset sets it to
`inline-flex` and owns the button's position and appearance.

## Behavior

The controller re-syncs `data-clear-input-filled` on every `turbo:render`. With `<hw:meta refresh />` (or `data-turbo-action="morph"`), idiomorph removes attributes the server HTML does not contain, so the clear button would no longer appear over `old()`-restored values. The listener re-applies or removes the attribute based on the current input value after the morph completes.

Listeners are delegated from the controller root, so replacing a target or reconnecting the controller does not retain
listeners on old targets or duplicate clear events. Disabled and readonly inputs cannot be cleared, including disabled
state inherited from a fieldset. The foundation hides their clear button without duplicating immutable state onto it,
so clearing becomes available again when the native control becomes editable.

Escape clears a nonempty `type="search"` input through the same `input` / `clear-input:cleared` event sequence as clicking the
button and stops that keypress from also closing an enclosing overlay. Empty inputs, composing input and keys already
prevented by another controller are left alone. A control such as Multi Select can keep its own Escape handling on the
search input before the event bubbles to this controller.

Drawer, Alert Dialog and the mobile Sidebar also defer their earlier Escape dismissal to an enhanced, nonempty and
editable search inside their own panel. Empty, readonly, disabled or unenhanced fields retain normal overlay dismissal.

Overlay coordination reads the generic `data-hotwire-escape-clear` capability on the native control, not controller names,
Stimulus targets or visual classes. This controller advertises it only on search inputs while connected with both targets
ready and removes it when disconnected or when a required target disappears. The overlay reads the current value, type, readonly and disabled
state when Escape arrives, so programmatic value changes without an `input` event keep the same behavior.
Keyboard events and `pageshow` resynchronize the visual state, including after browser history restoration; a Turbo morph
that retains the controller also retains its Escape capability.

Escape capability, filled and clear-button visibility state are registered with the package's
[snapshot normalizer](../turbo-snapshots.md). Restored HTML does not claim an active controller or hide native search
clearing while waiting for lazy reconnection; the input value and unrelated application classes are preserved.

Missing targets are tolerated during DOM replacement. Disconnecting or removing a target retires its enhancement state;
the native search cancel button remains available before enhancement or when the custom clear control is absent.

## Targets

| Target        | Description                        |
|---------------|------------------------------------|
| `input`       | The input to be cleared            |
| `clearButton` | The button that triggers the clear |

## Events

| Event                 | Description                                         |
|-----------------------|-----------------------------------------------------|
| `input`               | Native input event fired after the value is cleared |
| `clear-input:cleared` | Fired on the input after clearing. Bubbles.         |
