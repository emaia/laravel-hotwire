# Spinner

Loading indicator for pending UI states. Pure HTML/CSS, no JavaScript.

## Usage

```blade
<hw:spinner />
```

The component renders an accessible SVG status indicator with `data-slot="spinner"`, `role="status"` and
`aria-label="Loading"`. When `prefers-reduced-motion: reduce` is active, the rotating animation becomes a slow opacity
pulse. Application CSS can disable that pulse by overriding `animation` on the slot.

## Size

The selected preset matches the shadcn base-nova reference with a default `size-4` spinner. The spinner inherits the current
text color, so it keeps contrast inside buttons, badges and other colored containers. Override the size or color with any
utility class:

```blade
<hw:spinner />
<hw:spinner class="size-6" />
<hw:spinner class="size-8 text-primary" />
```

## In Buttons And Badges

Use `data-icon` when the spinner sits next to a label so button and badge spacing can adapt.

```blade
<hw:button disabled>
    <hw:spinner data-icon="inline-start" />
    Loading...
</hw:button>

<hw:badge>
    <hw:spinner data-icon="inline-start" />
    Syncing
</hw:badge>
```

## Busy indicators

Without props the spinner always renders. `busy-when` shows it only while a busy state Turbo already announces is
active:

| Value   | Shown while                                                              |
|---------|--------------------------------------------------------------------------|
| `form`  | the closest `<form>` submits (`aria-busy="true"`)                        |
| `frame` | the closest `<turbo-frame>` loads (`aria-busy="true"`)                   |
| `visit` | Turbo visits another page (`aria-busy="true"` on `<html>`)               |
| `self`  | the spinner itself carries `aria-busy="true"`, for application-set state |

```blade
<form method="post" action="/codes/verify">
    <hw:input-otp name="code" auto-submit />
    <hw:spinner busy-when="form" />
</form>

<turbo-frame id="results">
    <hw:spinner busy-when="frame" />
    ...
</turbo-frame>
```

Turbo marks the form, frame or page rather than the control that started the request, so these indicators describe an
area. For the button that submits a form, use [`<hw:button busy>`](./button.md#busy-state-while-submitting), which also
covers a submitter outside its form. Other unknown values fail at render.

## Styling hooks

- `data-slot="spinner"`
- `data-busy-when="form|frame|visit|self"` when `busy-when` is set
- `data-icon="inline-start|inline-end"`
