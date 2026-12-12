# Navigation Menu

Use `<hw:navigation-menu>` for site navigation with direct links and rich submenus, rendered inline or loaded through Turbo Frames.
Use [Navbar](navbar.md) for navigation that only needs links or buttons.

## Inline submenus

Put top-level entries in `.list`, each with a `.trigger`, a `.link`, or both inside an `.item`. Put all submenu panels in
one `.viewport` after the list. Match each trigger to its panel with a unique `value` within the menu.
Name the navigation landmark with `aria-label` or `aria-labelledby`.

```blade
<hw:navigation-menu id="main-nav" aria-label="Main">
    <hw:navigation-menu.list>
        <hw:navigation-menu.item>
            <hw:navigation-menu.trigger value="products">Products</hw:navigation-menu.trigger>
        </hw:navigation-menu.item>
        <hw:navigation-menu.item>
            <hw:navigation-menu.trigger value="resources">Resources</hw:navigation-menu.trigger>
        </hw:navigation-menu.item>
        <hw:navigation-menu.item>
            <hw:navigation-menu.link href="/about" :current="request()->is('about')">About</hw:navigation-menu.link>
        </hw:navigation-menu.item>
    </hw:navigation-menu.list>

    <hw:navigation-menu.viewport>
        <hw:navigation-menu.content value="products" class="w-72">
            <p>Find the right tools for your team.</p>
            <hw:navigation-menu.link href="/products">All products</hw:navigation-menu.link>
        </hw:navigation-menu.content>
        <hw:navigation-menu.content value="resources" class="w-96">
            <div class="grid grid-cols-2 gap-3">
                <hw:navigation-menu.link href="/docs">Documentation</hw:navigation-menu.link>
                <hw:navigation-menu.link href="/examples">Examples</hw:navigation-menu.link>
            </div>
        </hw:navigation-menu.content>
    </hw:navigation-menu.viewport>
</hw:navigation-menu>
```

Mouse hover is enabled by default. Set `:hover="false"` on the root for button-operated submenus.
Keyboard and touch support require no additional configuration.

When embedding this component in an interactive [Dropdown](dropdown.md), set `:close-on-select="false"` on the
Dropdown so it does not dismiss itself when a submenu trigger is clicked.

## Links with submenus

When a top-level entry also has a destination, put a link and a separate submenu button in the same item.
Give the link, trigger and content the same `value`:

```blade
<hw:navigation-menu id="main-nav" aria-label="Main">
    <hw:navigation-menu.list>
        <hw:navigation-menu.item>
            <hw:navigation-menu.link href="/products" value="products"
                :current="request()->is('products')">Products</hw:navigation-menu.link>
            <hw:navigation-menu.trigger value="products" aria-label="Products submenu" />
        </hw:navigation-menu.item>
    </hw:navigation-menu.list>
    <hw:navigation-menu.viewport>
        <hw:navigation-menu.content value="products">
            <hw:navigation-menu.link href="/products/new">New products</hw:navigation-menu.link>
            <hw:navigation-menu.link href="/products/all">All products</hw:navigation-menu.link>
        </hw:navigation-menu.content>
    </hw:navigation-menu.viewport>
</hw:navigation-menu>
```

Use the link for the destination and the button for the submenu. The link's `value` also associates it with the submenu
for hover; it does not replace the button.

Give icon-only triggers an accessible name with `aria-label` or `aria-labelledby`, and translate it in your application.
Do not put `href` on `.trigger` or nest a button inside a link. Omit the link's `value` for a direct link with no submenu;
omit the link entirely when the entry should only open a submenu.

## Viewport anchoring

Use the default `anchor="trigger"` for compact menus with panels positioned at their buttons.

Use `anchor="menu"` for a wide mega menu anchored to the navigation as a whole. Set `--navigation-menu-max-width` on
the viewport to limit its width, and use your own grid or columns inside each content panel.

```blade
<hw:navigation-menu anchor="menu" aria-label="Main">
    {{-- Navigation list and triggers --}}
    <hw:navigation-menu.viewport class="[--navigation-menu-max-width:60rem]">
        {{-- Submenu panels --}}
    </hw:navigation-menu.viewport>
</hw:navigation-menu>
```

The default maximum width in menu mode is `68rem` horizontally and `30rem` vertically.
Set `orientation="vertical"` on the root for a vertical navigation list.

## Lazy Turbo Frame submenu

Set `src` on a panel to request its content on first opening. Use the panel slot for the loading placeholder and set
an explicit `frame` ID to match in the endpoint's response.

```blade
{{-- Inside the viewport; the matching trigger has value="guides". --}}
<hw:navigation-menu.content value="guides" frame="navigation-guides" src="/navigation/guides" class="w-80">
    <p>Loading guides…</p>
</hw:navigation-menu.content>
```

`/navigation/guides` returns HTML containing a matching frame:

```blade
<turbo-frame id="navigation-guides">
    <hw:navigation-menu.link href="/guides/first-steps">First steps</hw:navigation-menu.link>
    <hw:navigation-menu.link href="/guides/deploying">Deploying</hw:navigation-menu.link>
</turbo-frame>
```

On `.content`, `frame` names the response frame. On `.link`, it selects the navigation destination:

```blade
<hw:navigation-menu.link href="/guides/first-steps" frame="main">First steps</hw:navigation-menu.link>
```

Links in the loaded submenu use full-page navigation unless you set `frame` or `data-turbo-frame`.

## Props

| Part | Prop | Default | Description |
| --- | --- | --- | --- |
| Root | `id` | Generated | Stable ID for the navigation landmark and its disclosures. |
| Root | `orientation` | `horizontal` | Use `horizontal` or `vertical` navigation. |
| Root | `anchor` | `trigger` | Follow the active trigger, or use `menu` for the shared mega-menu placement. |
| Root | `hover` | `true` | Open submenus on mouse hover. |
| Root | `open-delay` | `100` | Initial hover delay, in milliseconds. |
| Root | `close-delay` | `180` | Pointer-leave delay, in milliseconds. |
| Trigger, content | `value` | Required | Matching non-empty value, unique within the menu. |
| Trigger | `chevron` | `true` | Show the disclosure indicator. |
| Trigger | `disabled` | `false` | Disable the disclosure button. |
| Link | `href` | Required | Native link destination. |
| Link | `value` | `null` | Match the submenu trigger when pairing a link and button. Omit for a direct link without a submenu. |
| Link | `current` | `false` | Set `aria-current="page"`. |
| Link | `frame` | `null` | Optional Turbo Frame destination. |
| Content | `src` | `null` | Optional URL requested on first opening. |
| Content | `frame` | Generated | Frame ID to match in the `src` response. |

Other HTML attributes, including `class`, pass through to each part. Configure the root through its props rather
than overriding `data-navigation-menu-*` attributes.

## Styling hooks

Use these selectors for [preset overrides](../theming.md):

| Slot | Element |
| --- | --- |
| `data-slot="navigation-menu"` | Navigation landmark; `data-orientation` and `data-anchor` identify the layout and anchor. |
| `data-slot="navigation-menu-list"` | Top-level list. |
| `data-slot="navigation-menu-item"` | A top-level entry. |
| `data-slot="navigation-menu-trigger"` | Disclosure button; `data-state` and `aria-expanded` track the open panel. |
| `data-slot="navigation-menu-trigger-icon"` | Optional chevron. |
| `data-slot="navigation-menu-link"` | Navigation link; `aria-current="page"` marks the current page. |
| `data-slot="navigation-menu-content"` | Submenu panel. |
| `data-slot="navigation-menu-viewport"` | Shared submenu surface. |
