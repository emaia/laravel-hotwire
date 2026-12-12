# Navigation Menu Controller

Add submenus to site navigation. Use [`<hw:navigation-menu>`](../components/navigation-menu.md) for ready-to-use
markup, configuration and examples.

**Identifier:** `navigation-menu`.

## Values

| Value | Type | Default | Purpose |
| --- | --- | --- | --- |
| `hover` | Boolean | `true` | Enable mouse-hover opening. |
| `openDelay` | Number | `100` | Initial hover delay, in milliseconds. |
| `closeDelay` | Number | `180` | Pointer-leave delay, in milliseconds. |

For standalone markup, use attributes such as `data-navigation-menu-hover-value="false"`.
With the Blade component, use the corresponding `hover`, `open-delay` and `close-delay` props.

## Markup contract

When writing your own markup, provide these targets inside the controller root:

| Target | Markup |
| --- | --- |
| `list` | Top-level list of entries. |
| `trigger` | Native `type="button"` with `aria-expanded="false"` and `aria-controls` pointing to its panel ID. |
| `link` | Native navigation anchor. |
| `content` | Panel with `role="group"`, the ID referenced by its trigger, and `aria-labelledby` naming that trigger. Start with `hidden inert`. |
| `viewport` | Shared container for the panels. Start with `hidden inert`. |

Use a named `<nav>` and list semantics, not `role="menu"` or `role="menubar"`. Name icon-only buttons with
`aria-label` or `aria-labelledby`.
Retain the component's `data-slot` attributes to use the package CSS.

Set `data-orientation="horizontal|vertical"` and `data-anchor="trigger|menu"` on the root for the layout.

### Links with submenus

Keep the destination anchor and submenu button as separate controls. Set `data-navigation-menu-trigger-id` on the
top-level link to the matching button's ID. Bind `pointerenter->navigation-menu#hoverLink` and
`pointerleave->navigation-menu#cancelOpen` on that link, leaving its click behavior native.
The [Blade example](../components/navigation-menu.md#links-with-submenus) supplies the association through `value`.

### Actions

Use `navigation-menu#toggle` on a submenu button and `navigation-menu#close` for an explicit dismissal action.
The Blade component also wires hover, keyboard, focus, outside-click and Turbo listeners; using the controller directly
requires the same wiring.

## Styling

Use the component's [styling hooks](../components/navigation-menu.md#styling-hooks) for preset overrides.
Set `--navigation-menu-max-width` on the viewport to cap its width in `anchor="menu"` mode. Leave panel positioning
and measured dimensions to the controller.
