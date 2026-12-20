# Button

Displays a button or a component that looks like a button.

## Basic Usage

```blade
<hw:button>Save</hw:button>
```

Renders a native `<button type="button">` with semantic styling hooks. The selected CSS preset applies the visual style.

## Variants

```blade
<hw:button variant="default">Default</hw:button>
<hw:button variant="destructive">Delete</hw:button>
<hw:button variant="outline">Cancel</hw:button>
<hw:button variant="secondary">Secondary</hw:button>
<hw:button variant="ghost">Ghost</hw:button>
<hw:button variant="link">Link</hw:button>
```

| Variant       | When to use                                                                          |
|---------------|--------------------------------------------------------------------------------------|
| `default`     | Primary action on a surface (e.g. "Save", "Submit")                                  |
| `destructive` | Irreversible action (e.g. alert-dialog destructive action)                           |
| `outline`     | Secondary action that should still be visible (e.g. alert-dialog cancel)             |
| `secondary`   | Tertiary action (e.g. "More options")                                                |
| `ghost`       | Action without a surface — pairs with `size="icon"` for icon-only buttons            |
| `link`        | Inline action that should look like a hyperlink                                      |

## Sizes

```blade
<hw:button size="xs">Extra small</hw:button>
<hw:button size="sm">Small</hw:button>
<hw:button size="default">Default</hw:button>
<hw:button size="lg">Large</hw:button>

<hw:button size="icon-xs"><hw:icon name="x" /></hw:button>
<hw:button size="icon-sm"><hw:icon name="x" /></hw:button>
<hw:button size="icon"><hw:icon name="x" /></hw:button>
<hw:button size="icon-lg"><hw:icon name="x" /></hw:button>
```

| Size       | Use case                                            |
|------------|-----------------------------------------------------|
| `xs`       | Inline actions, badge-like buttons                  |
| `sm`       | Compact forms, dropdown menu items                  |
| `default`  | Most actions; toolbars; form footers                |
| `lg`       | Hero CTAs                                           |
| `icon-xs`  | Tight icon button (badge close, avatar overlay)     |
| `icon-sm`  | Compact icon button                                 |
| `icon`     | Default icon button (e.g. Modal close)              |
| `icon-lg`  | Large icon button (toolbar primary)                 |

Exact dimensions are preset-owned. Use `data-size` selectors in app CSS if you need to customise them.

## Attaching a Stimulus controller / action

Blade's component parser doesn't accept `{{ $bag }}` as a bare attribute spread inside a component tag — so the usual `{{ stimulus()->controller(…)->action(…) }}` idiom can't go directly on `<hw:button>`. Pass it via the named `:stimulus` prop instead:

```blade
<hw:button
    as="a"
    href="{{ route('tasks.create') }}"
    :stimulus="stimulus()->controller('hotkey')->action('hotkey', 'click', 'keydown.n@window')"
    data-turbo-frame="modal"
>
    New Task
</hw:button>
```

The `:stimulus` prop accepts the output of `stimulus()`, `stimulus_controller()`, `stimulus_action()` or `stimulus_target()` (they are both `Htmlable` and `Arrayable`). It is merged with the regular attribute bag, so existing `data-controller` / `data-action` you pass via plain HTML attributes compose with the prop and repeated tokens are deduplicated.

If you don't have a Stimulus binding, omit the prop — the rendered button has no extra `data-*` overhead.

## Targeting a Turbo Frame

Use `frame` to render `data-turbo-frame` without writing the raw attribute manually:

```blade
<hw:button as="a" href="{{ route('tasks.create') }}" frame="modal">
    New task
</hw:button>
```

This renders `data-turbo-frame="modal"`. `frame` accepts a string or object; objects resolve through `dom_id()`. `null`,
`false`, empty strings, and whitespace-only strings omit the attribute. If you pass an explicit `data-turbo-frame`, it
wins over `frame`; bind it to `false` to suppress the prop explicitly.

For a frame-backed Modal, Sheet or Drawer, `overlay-size` / `overlay-side` provide presentation hints before loading
content. When `frame` is `modal`, `sheet` or `drawer`, the receiving family comes from it; a host with another Frame id
needs `overlay` to name the family. These props require an enabled anchor targeting a frame; a disabled anchor omits the
hints. Modal accepts size only, Sheet accepts `left`, `right`, `top`, `bottom`, and Drawer accepts `up`, `right`,
`down`, `left` (`top`/`bottom` aliases). Invalid combinations throw rather than silently doing nothing.
The `size` prop above styles the **button**; `overlay-size` styles the destination overlay.

```blade
<hw:button as="a" href="/customers/create" frame="modal" overlay-size="sm">New customer</hw:button>
<hw:button as="a" href="/sales/create" frame="drawer" overlay-side="right" overlay-size="32rem">New sale</hw:button>
<hw:button as="a" href="/cart" frame="cart-panel" overlay="drawer" overlay-side="right">Cart</hw:button>
```

Inside a form, `overlay-return` names the [`<hw:overlay-return>`](./overlay-return.md) region that receives the record
created in the opened overlay:

```blade
<hw:button as="a" href="/customers/create" frame="modal" overlay-return="customer">New customer</hw:button>
```

See [frame-or-page presentation](./frame-or-page.md#presentation-per-frame-opening) for response precedence and reset.

## Controlling Turbo history

Set the default history behavior on the destination frame. Use `advance` when each frame navigation should push a URL,
or `replace` when it should update the current history entry:

```blade
<hw:frame id="results" advance>
    ...
</hw:frame>

<hw:button
    as="a"
    href="{{ route('tasks.index', ['status' => 'done']) }}"
    frame="results"
>
    Done
</hw:button>
```

The link targets `results` and follows the frame's `advance` policy. When one link should differ from that default, pass
Turbo's native `data-turbo-action` attribute directly:

```blade
<hw:button
    as="a"
    href="{{ route('tasks.index', ['status' => 'done']) }}"
    frame="results"
    data-turbo-action="replace"
>
    Done
</hw:button>
```

Button deliberately has no `action`, `advance`, or `replace` prop. Those names would only rename a native Turbo
attribute without adding resolution or validation. See [`<hw:frame>`](./frame.md#url-history-actions) for the host-level
aliases and precedence rules.

## Keyboard shortcuts

Use `hotkey` to mount the `hotkey` controller on the button and click it from a global keydown action:

```blade
<hw:button type="submit" hotkey="ctrl+s">
    Save
</hw:button>
```

Multiple shortcuts are separated by spaces. `cmd` is normalized to Stimulus' `meta` modifier; no platform detection is
performed.

```blade
<hw:button hotkey="cmd+s ctrl+s">
    Save
</hw:button>
```

This renders actions for `keydown.meta+s@window->hotkey#click` and `keydown.ctrl+s@window->hotkey#click`.

Shortcut behavior and shortcut display are separate. If the key should be visible, compose `<hw:kbd>` in the button
slot; `hotkey` only wires the action:

```blade
<hw:button type="submit" hotkey="cmd+s">
    Save <hw:kbd>⌘S</hw:kbd>
</hw:button>
```

## Tooltip

Use `tooltip` to mount the `tooltip` controller and set concise string content:

```blade
<hw:button tooltip="Save changes" tooltip-side="bottom" tooltip-align="end" tooltip-motion="none">
    Save
</hw:button>
```

The `tooltip` prop is intentionally a lightweight Button convenience. Its string is escaped and rendered through the
same `<hw:tooltip>` source used by explicit composition. For rich content, mount the controller and place the component
inside the Button:

```blade
<hw:button data-controller="tooltip">
    Save
    <hw:tooltip>Save changes <hw:kbd>⌘S</hw:kbd></hw:tooltip>
</hw:button>
```

For conditional display, pass `tooltip-enabled-when` with the selector expected by the tooltip controller:

```blade
<hw:button
    tooltip="Only shown while collapsed"
    tooltip-side="right"
    tooltip-enabled-when="[data-slot=sidebar][data-collapsible=icon][data-mobile-state=closed]"
>
    <x-lucide-settings class="size-4" />
</hw:button>
```

For a confirmation after an action, such as a copy button, use `tooltip-manual`: the tooltip no longer opens on hover or
focus and only appears when an action calls `tooltip#show`. `tooltip-auto-close-after` closes it after that many
milliseconds. See [copy confirmation](../controllers/copy-to-clipboard.md#with-a-timed-tooltip) for a complete example.

When `tooltip` is active, configure tooltip values through Button props. Raw `data-tooltip-*` attributes are reserved for
the internal controller wiring and are ignored in favour of the explicit props.

## Busy state while submitting

`busy` shows a spinner on a submit Button while its Turbo form submits, with no classes to coordinate:

```blade
{{-- A leading icon: the spinner takes its place and the label stays --}}
<hw:button type="submit" busy>
    <hw:icon name="check" data-icon="inline-start" />
    Save
</hw:button>

{{-- No leading icon, or an icon-only button: the content hides and the spinner sits centred --}}
<hw:button type="submit" busy>Sign in</hw:button>

{{-- Hide the content even when the button has a leading icon --}}
<hw:button type="submit" busy="overlay">
    <hw:icon name="send" data-icon="inline-start" />
    Send
</hw:button>
```

The package's generated controller loader installs a small tracker that marks the button Turbo reports as the
submitter with `data-busy` until the submission ends, after an error, or before Turbo caches the page. Because it follows
the submitter Turbo reports, it works for:

- a submitter outside its form (`form="settings"`), such as a Save button in a page header;
- forms with several submit buttons: only the one that was pressed shows the spinner;
- a button that was already disabled for another reason: it never shows a spinner it did not start.

Either layout keeps the button's width and its accessible name; the spinner is decorative, and the form's `aria-busy`
remains the announcement of the pending request. Turbo still disables the submitter as usual.

Set `busy-delay` (milliseconds) to show the spinner only for submissions that take longer, or
`hotwire.button.busy_delay` for every busy Button. Content and spinner swap together, so a fast submission never
changes the button:

```blade
<hw:button type="submit" busy :busy-delay="150">Save</hw:button>
```

Limitations:

- `busy` needs `type="submit"` and renders a `<button>`; links and other buttons fail at render. Busy links that start
  a frame navigation or visit are not supported yet.
- It cannot combine with `data-turbo-submits-with`, which replaces the button content while it submits.
- A form submitted without a submitter, such as `form.requestSubmit()` from an auto-submitting field or Input OTP,
  marks no button. Show progress there with [`<hw:spinner busy-when="form" />`](./spinner.md#busy-indicators).
- The icon layout recognises only a direct `data-icon="inline-start"` child. A spinner at the button's icon size
  replaces it, so an icon with a custom size changes the button's width by the difference.
- Re-run `php artisan hotwire:install` (or `hotwire:check --fix`) after upgrading so the loader installs the tracker;
  `hotwire:check` reports a loader generated before it.

## Opening overlays

`opens`, `closes` and `toggles` take the `id` of a Modal, Sheet, Drawer, Popover or Dropdown and command it from
anywhere on the page, with `aria-controls` and a live `aria-expanded`:

```blade
<hw:button opens="filters" variant="outline">Filters</hw:button>
<hw:button opens="contact" exclusive>Talk to us</hw:button>
```

Use only one of them per button; they need a `<button type="button">`. See [overlay commands](../overlay-commands.md).

## Rendering as a different tag

By default the component renders `<button>`. Pass `as="a"` to render an anchor with the same look — useful when the action navigates to a different page:

```blade
<hw:button as="a" href="/dashboard">Dashboard</hw:button>

<hw:button as="a" variant="outline" href="{{ route('profile') }}">Profile</hw:button>
```

When `as="a"` is used, the `type` attribute is omitted (it has no meaning on `<a>`). Any HTML attribute the anchor needs — `href`, `target`, `rel`, `download` — passes through as usual. A disabled anchor omits `href` and frame metadata and receives `aria-disabled="true"` and `tabindex="-1"`.

`as` is trimmed, lowercased, and restricted to `button` (default) or `a`. Unsupported values are rejected. Native
button `type` is likewise restricted to `button`, `submit`, or `reset`.

## Props

| Prop                       | Type                          | Default     | Description                                                                                                                                                                   |
|----------------------------|-------------------------------|-------------|-------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| `variant`                  | `string`                      | `'default'` | One of `default`, `destructive`, `outline`, `secondary`, `ghost`, `link`                                                                                                      |
| `size`                     | `string`                      | `'default'` | One of `xs`, `sm`, `default`, `lg`, `icon-xs`, `icon-sm`, `icon`, `icon-lg`                                                                                                   |
| `type`                     | `string`                      | `'button'`  | Native button type: `button`, `submit`, or `reset`. Ignored when `as="a"`.                                                                                                    |
| `as`                       | `string`                      | `'button'`  | Render `button` or `a`. Values are normalized and validated.                                                                                                                  |
| `slotName`                 | `string`                      | `'button'`  | Internal escape hatch for shipped components that need a button element with a more specific `data-slot`. Most apps should not set this.                                      |
| `frame`                    | `string\|object\|false\|null` | `null`      | Render `data-turbo-frame` for links/actions targeting a Turbo Frame. Objects use `dom_id()`; false/blank omit it; explicit `data-turbo-frame` wins.                           |
| `overlay`                  | `?string`                     | `null`      | Receiving family (`modal`, `sheet`, `drawer`) when `frame` is not one of those ids.                                                                                           |
| `overlay-side`             | `?string`                     | `null`      | Sheet side or Drawer direction hint for the opened overlay.                                                                                                                   |
| `overlay-size`             | `?string`                     | `null`      | Modal preset/CSS max-width or Sheet/Drawer dimension hint for the opened overlay.                                                                                             |
| `overlay-return`           | `?string`                     | `null`      | Name of the parent [`<hw:overlay-return>`](./overlay-return.md) region that receives the created record.                                                                      |
| `hotkey`                   | `string\|null`                | `null`      | Mount `hotkey` and click the button from one or more global keyboard shortcuts. `cmd` maps to `meta`.                                                                         |
| `tooltip`                  | `string\|null`                | `null`      | Mount `tooltip` and render its escaped text through the shared Tooltip source.                                                                                                |
| `tooltip-side`             | `string\|null`                | `null`      | Set `data-tooltip-side-value` when `tooltip` is active.                                                                                                                       |
| `tooltip-align`            | `string\|null`                | `null`      | Set `data-tooltip-align-value` when `tooltip` is active.                                                                                                                      |
| `tooltip-motion`           | `string\|null`                | `null`      | Set `data-tooltip-motion-value` to `default` or `none` when `tooltip` is active.                                                                                              |
| `tooltip-enabled-when`     | `string\|null`                | `null`      | Set `data-tooltip-enabled-when-value` when `tooltip` is active.                                                                                                               |
| `tooltip-manual`           | `bool`                        | `false`     | Open the tooltip only through `tooltip#show`, not on hover or focus.                                                                                                          |
| `tooltip-auto-close-after` | `int\|null`                   | `null`      | Close a manual tooltip after this many milliseconds.                                                                                                                          |
| `busy`                     | `bool\|string`                | `false`     | Show a spinner while this submit button's form submits: `true` picks the layout from a leading icon, `"overlay"` always hides the content. See [Busy state](#busy-state-while-submitting). |
| `busy-delay`               | `int\|null`                   | config      | Milliseconds before the busy swap; defaults to `hotwire.button.busy_delay` (0).                                                                                               |
| `opens`                    | `string\|null`                | `null`      | Id of an overlay this button opens from anywhere on the page. See [Opening overlays](#opening-overlays).                                                                       |
| `closes`                   | `string\|null`                | `null`      | Id of an overlay this button closes.                                                                                                                                          |
| `toggles`                  | `string\|null`                | `null`      | Id of an overlay this button opens or closes.                                                                                                                                 |
| `exclusive`                | `bool`                        | `false`     | With `opens`, close the other open dialogs first.                                                                                                                             |
| `stimulus`                 | `Htmlable\|null`              | `null`      | Optional Stimulus binding from `stimulus()`, `stimulus_controller()`, `stimulus_action()` or `stimulus_target()`. Pass via `:stimulus="..."`; merged with regular attributes. |

All other HTML attributes (`id`, `name`, `disabled`, `aria-*`, `data-*`, `href`, `target`, `class`) pass through to the rendered element. Package styling is not emitted as inline classes; presets target the data attributes below.

## Styling hooks

Every rendered button carries:

- `data-slot="button"`
- `data-variant="<variant>"`
- `data-size="<size>"`

Useful for app CSS hooks (`[data-variant="destructive"]:focus { ... }`) and automated tests that target a button without depending on Tailwind class strings.

A Button rendered with `busy` also carries:

- `data-busy-layout="auto|overlay"`
- `data-busy` while its submission is in flight
- `data-slot="button-content"` around the content, a structural wrapper that takes no box until the overlay layout hides it

## Already integrated in shipped components

`<hw:button>` is wired into the components that ship with the package — you don't need to use it directly to benefit from the consistency:

- **Modal close button** — `variant="ghost" size="icon"` wrapping `<hw:icon name="x" />`.
- **Alert-dialog cancel/action** — `outline` and `default` respectively. Pass `confirm-variant="destructive"` for destructive actions; `$cancelClass` and `$confirmClass` are forwarded as `class` attributes on the inner buttons.
