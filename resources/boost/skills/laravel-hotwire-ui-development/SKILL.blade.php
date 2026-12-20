---
name: laravel-hotwire-ui-development
description: >-
  Compose Laravel Hotwire display, feedback, navigation, overlay and utility components with accessible structure,
  nested overlay behavior, semantic data slots, themes, presets, and application styling.
---
@php
    $prefix = config('hotwire.prefix', 'hw');
    $component = static fn (string $name): string => "<{$prefix}:{$name}>";
    $open = static fn (string $name, string $attributes = ''): string => "<{$prefix}:{$name}".($attributes === '' ? '' : " {$attributes}").'>';
    $close = static fn (string $name): string => "</{$prefix}:{$name}>";
@endphp
# Laravel Hotwire UI Development

## When to use

Load this skill for components in the display, feedback, navigation, overlay and utility catalog categories; for
component composition and accessibility; or for preset/theme work. Run `php artisan hotwire:docs <name> --component`
before using an unfamiliar component or prop.

## Composition contract

- Package components render semantic structure and hooks such as `data-slot`, `data-variant`, `data-size`, `data-state`
  and ARIA/native state. Presets turn those hooks into appearance.
- Components may merge an application `data-controller` with internal controllers. Never replace the whole attribute or
  write protected `data-{internal-controller}-*` configuration when a documented prop exists.
- Prefer component events and an additional application controller over forking a closed component controller.
- Use stable unique ids for controls, overlays, frame hosts and morph targets.
- Preserve semantic labels, descriptions, roles and keyboard behavior when composing subcomponents manually.

For a list of reusable partials, wrap them in `{!! $component('reveal') !!}` and let the parent own direct-child mode;
it emits `data-reveal-children` automatically and keeps the partial markup neutral. Structural CSS matches
`data-reveal-item` globally, so add that marker only at the Reveal composition site. For an intentionally standalone
item updated by Streams, add `data-reveal-skip` to the payload when its entrance should not replay.

Use `php artisan hotwire:components` to see dependencies. The catalog is broad; do not substitute an invented component
name for a documented one.

## Overlay selection

| Interaction | Prefer |
| --- | --- |
| Centered task/dialog | `{!! $component('modal') !!}` |
| Destructive confirmation with captured action | `{!! $component('alert-dialog') !!}` |
| Edge panel with drawer gesture/direction semantics | `{!! $component('drawer') !!}` |
| Edge-aligned dialog panel | `{!! $component('sheet') !!}` |
| Anchored action menu | `{!! $component('dropdown') !!}` |
| Anchored non-modal content | `{!! $component('popover') !!}` |
| Hover/focus preview | `{!! $component('hover-card') !!}` |
| Concise non-interactive help | `{!! $component('tooltip') !!}` inside the trigger |

Set an explicit accessible title/description or ARIA label. Do not remove focus management, Escape handling, inert state
or focus return to obtain a visual effect.

Tooltip content comes from a local template, not a Stimulus HTML value. Prefer the `tooltip` string prop on Button, Color
Scheme Toggle and Sidebar Menu Button, or mount `tooltip` on the actual trigger and place one
`{!! $component('tooltip') !!}` inside it for rich, non-interactive package styling. A standalone controller can instead
target an application-owned `<template data-tooltip-target="template">` with one custom-styled root and an optional
`data-tooltip-arrow`; it does not require package slots or select Tooltip preset CSS.

## Opening overlays from elsewhere

Open, close or toggle a Modal, Sheet, Drawer, Popover or Dropdown by its `id` from any button with `command` (`open`,
`close` or `toggle`) and `command-for`; add `command-exclusive` to close the other open dialogs first. Application JavaScript dispatches a
`CommandEvent` with `--open`, `--close` or `--toggle` on the element with the id, and reads `data-state` there. Do not
call `getControllerForElementAndIdentifier`, scan `application.controllers` or click an internal trigger to open or
close an overlay. Use `close-when="(min-width: …)"` on a Sheet, Drawer or Modal that must not stay open past a
breakpoint.

```blade
{!! $open('button', 'command="open" command-for="saved-searches"') !!}Saved searches{!! $close('button') !!}
{!! $open('sheet', 'id="site-menu" close-when="(min-width: 64rem)"') !!}…{!! $close('sheet') !!}
```

## Nested overlays

Render independent overlay roots as siblings in the layout, with unique ids and Frame ids. Opening a child suspends the
parent focus trap; only the top overlay handles Escape. Scroll locks remain reference-counted until the final locking
overlay closes.

```blade
{!! $open('modal', 'id="user-modal-shell" frame="user-modal" size="lg"') !!}{!! $close('modal') !!}
{!! $open('modal', 'id="roles-modal-shell" frame="roles-modal" size="md"') !!}{!! $close('modal') !!}

{!! $open('button', 'as="a" href="/users/1/roles" data-turbo-frame="roles-modal"') !!}
    Manage roles
{!! $close('button') !!}
```

Do not nest a destructive form inside an update form. Do not duplicate a raw frame already owned by an overlay root.
Render overlay subcomponents under their owning root so they receive the required context. For a complete server-driven
workflow, load `laravel-hotwire-turbo-workflows`.

## Component-owned behavior

When a component prop activates a controller, use that prop. Examples include Button `hotkey`, Form `auto-submit`, and
overlay motion/position props. Unsupported internal `data-*` may be filtered and fail silently. Use the `stimulus` prop
where documented to add application controllers/actions without clobbering the component wiring.

Only components with an intentionally open integration surface expose a `controller` prop. Do not assume every
controller-backed component can swap identifiers; composition is the default extension path.

## Styling

Read [styling and preset rules](references/styling.md) before changing appearance. Core rules:

- Use semantic tokens, never package-authored raw color utilities.
- Dark mode is `<html data-theme="dark">`, not a `dark` class.
- Put visual appearance in preset selectors targeting `data-slot`.
- Put mechanics whose absence breaks behavior in structural CSS.
- Do not add Tailwind `@source` for imported package presets.
- Closed Presence states must remain measurable during exit motion; do not force `display: none` before Presence applies
  `hidden`.

For a registry-derived custom preset without a shipped preset's selector choices:

```bash
php artisan hotwire:make-preset brand
```

This emits neutral base rules for visual slots, including required custom-property defaults: it is an anatomy checklist,
not a styled preset. Add `--from=nova` or `--from=bloom` only when that preset's full current structure is the intended
starting point. Either output is an application-owned snapshot: package upgrades do not merge copied visual rules or
preset-base changes, and `--force` replaces the target file. The live `foundation.css` facade carries shared foundation
topology changes without modifying the snapshot.

For a selective bundle:

```bash
php artisan hotwire:bundle-preset --preset=nova --components=button,field,input,modal --include=tooltip --output=resources/css/hotwire.css
```

Choose `--preset=bloom` to build the same selection with Bloom instead.

Use `--include` for components emitted dynamically by Streams or JavaScript because static scanning cannot discover them.
Controllers do not select package visual modules. Do not import a full preset and a selective bundle together, and never
hand-edit a generated bundle. After package upgrades, replay its recorded selection with
`php artisan hotwire:bundle-preset --from=resources/css/hotwire.css --force`; `hotwire:check --fix` only performs this
regeneration when a v2 hash proves the bundle was not externally edited.

## Verify

Run `php artisan hotwire:check`. Manually verify keyboard navigation, focus return, Escape, nested overlay behavior,
light/dark themes, mobile layout and the component both inside and outside Turbo Frames.

## See also

- `laravel-hotwire-forms` for accessible field and validation contracts.
- `laravel-hotwire-turbo-workflows` for frame-backed overlays and server reconciliation.
- `laravel-hotwire-stimulus-controllers` for application behavior composed onto components.
