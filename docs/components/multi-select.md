# Multi Select

Multi-value select control for forms. It renders a native hidden `<select multiple>` for submission and uses the
`multi-select` Stimulus controller for the custom trigger, searchable listbox, selection state and Floating UI
positioning.

The list search uses `<hw:input-group>` with `<hw:input type="search">`, so the search icon is composed through the same
addon primitive available to applications and the clear button is an actual tabbable control instead of the
browser-native clear affordance, which is not consistently reachable by keyboard tab order. The native cancel button is
suppressed while the package owns clearing; the input retains native search semantics.

The popup keeps action/status controls outside the listbox semantics: `select-all` is a button action, while the empty
message is a status message shown next to the list rather than a listbox option.

## Usage

```blade
<hw:multi-select
    name="status[]"
    :options="['active' => 'Active', 'paused' => 'Paused', 'archived' => 'Archived']"
    :selected="request('status', [])"
/>
```

## With Select All And Max

```blade
<hw:multi-select
    name="tags[]"
    :options="$tags->pluck('name', 'id')->all()"
    select-all
    sort-selected
    :max="3"
/>
```

## Closing after selection

By default, the list stays open when you select or deselect an option. With `close-list-on-item-select`,
selecting an individual option closes the list and returns focus to the trigger. Deselecting keeps the list
open and the option focused, so you can pick a replacement immediately. Select all and Clear all keep the list open.

```blade
<hw:multi-select name="reviewers[]" :options="$reviewers" :max="1" close-list-on-item-select />
```

With `:max="1"`, the underlying `<select multiple>` still uses an array field name. The limit disables the
other options while one is selected.
To change reviewers, reopen the list, deselect the current reviewer, then select another. Use
[Select](select.md) when choosing a new option should replace the current one directly.

## Auto-submit

Each selection change submits the enclosing auto-submit form once, including select all and clear all:

```blade
<hw:form method="get" action="/items" auto-submit>
    <hw:multi-select name="status" :options="$statuses" auto-submit />
</hw:form>
```

Changes submit immediately by default. To batch quick successive toggles, debounce explicitly:

```blade
<hw:multi-select name="status" :options="$statuses" auto-submit="debounced" auto-submit-delay="500" />
```

Typing in the search box filters options without submitting. Form resets and restored Turbo snapshots do not submit.

A page-level submit replaces the whole page, so the open list closes after the first toggle. To keep it open while the
results update, submit into a Turbo Frame that does not contain the multi-select:

```blade
<hw:form method="get" action="/items" frame="results" auto-submit>
    <hw:multi-select name="status" :options="$statuses" auto-submit />
</hw:form>

<turbo-frame id="results">
    ...
</turbo-frame>
```

## Field Labels

Inside `<hw:field>`, Multi Select registers its visible trigger as the label target. Its optional search input belongs to
the popup and never replaces that association:

```blade
<hw:field name="categories" label="Categories">
    <hw:multi-select :options="$categories" />
</hw:field>
```

The label keeps `for="categories"` whether search is enabled or disabled.

## Positioning

The listbox uses the shared Floating UI helper and supports Dropdown's core side, alignment, offset, strategy, flip, and
shift props. Multi Select uses `strategy="fixed"` by default and promotes the panel to the browser's native top layer
when supported, so it can cross clipped Drawer, Modal and scroll-container boundaries:

```blade
<hw:multi-select side="bottom" align="end" width="w-72" />
```

Both strategies retain top-layer promotion. `fixed` uses viewport-relative coordinates; `absolute` uses page/document
coordinates while in the top layer, not the nearest positioned ancestor. In browsers without native Popover support,
`absolute` uses its normal offset parent and can still be clipped by ancestors.

The enter motion starts only after Floating UI resolves the first placement. If `flip` changes the preferred placement,
`data-side` and `data-align` expose the resolved placement used on screen. Superseded asynchronous positioning results
are ignored.

## Motion And Presence

The floating content is server-rendered with `data-state="closed" hidden inert`. During exit, `data-state="closed"` and
`inert` apply immediately, while `hidden` is deferred until the CSS motion finishes. The trigger also keeps
`data-multi-select-state="open|closed"` synchronized.

Use the root `motion` prop to disable motion:

```blade
<hw:multi-select
    name="status[]"
    :options="$statuses"
    motion="none"
/>
```

The selected preset transitions only `opacity`, `scale`, and `translate`. Custom CSS may use transitions or finite animations
keyed by the content's `data-state`, but the closed-state selector must never apply `display: none` or `hidden`; Presence
owns the `hidden` attribute. Rapid reopen cancels stale exit cleanup, and `prefers-reduced-motion: reduce` skips motion.

## Search Icon

Multi Select renders a small inline search SVG by default. Override the `searchIcon` slot when your application uses a
specific icon set:

```blade
<hw:multi-select name="status[]" :options="$statuses">
    <x-slot:searchIcon>
        <x-lucide-search class="size-4" />
    </x-slot:searchIcon>
</hw:multi-select>
```

## Props

| Prop | Default | Description |
| --- | --- | --- |
| `name` | `null` | Submitted field name. Appends `[]` automatically when missing. |
| `id` | derived | String or model trigger id; see [stable component ids](../recipes/stable-component-ids.md). |
| `options` | `[]` | Value/label options. |
| `selected` | `[]` | Initially selected values; flashed old input takes precedence when `old` is enabled. |
| `error-key` | `null` (derived) | Override the Laravel validation and old-input lookup key. By default, derives from `name` or inherits the enclosing Field's key. |
| `old` | `true` | Restore selected values from `old($errorKey, $selected)`; set `:old="false"` to use only `selected`. |
| `placeholder` | `Select options` | Trigger text when nothing is selected. |
| `search` | `true` | Render the search input. |
| `search-placeholder` | `Search...` | Placeholder and accessible label for the search input when `search` is enabled. |
| `empty-text` | `No options found.` | Message shown when the option list is empty or the search has no matches. |
| `select-all` | `false` | Render a select-all action button before the listbox. |
| `select-all-text` | `Select all` | Label for the `select-all` button when not all visible options are selected. |
| `deselect-all-text` | `Clear all` | Label for the `select-all` button when all visible options are selected; activating it clears those options. |
| `max` | `null` | Maximum selected options. |
| `list-all` | `false` | Show selected labels instead of a count. |
| `list-all-limit` | `3` | Maximum labels shown when `list-all` is enabled before appending the hidden count text; use `0` to show every label. |
| `list-all-more-text` | `+:count more` | Template appended after the visible labels when `list-all-limit` is exceeded; use `:count` for the hidden count. |
| `selected-text` | `:count selected` | Summary shown when `list-all` is off and options are selected; use `:count` for the number selected. Give `singular\|plural` forms, as in `:count item\|:count items`, to pick by count; `list-all-more-text` accepts the same. |
| `sort-selected` | `false` | Move selected options to the top of the list while preserving their original relative order. |
| `close-list-on-item-select` | `false` | Close when selecting an individual option. Deselecting keeps the list open. |
| `side` | `bottom` | Preferred side for the floating listbox: `top`, `right`, `bottom` or `left`. |
| `align` | `start` | Alignment on the selected side: `start`, `center` or `end`. |
| `side-offset` | `4` | Distance between the trigger and listbox on the main axis. |
| `align-offset` | `0` | Offset along the cross axis. |
| `strategy` | `fixed` | Floating UI positioning strategy: viewport-relative `fixed` or page-relative `absolute` while in the top layer. |
| `flip` | `true` | Allow Floating UI to flip the listbox when there is not enough room. |
| `shift` | `true` | Allow Floating UI to shift the listbox to stay in view. |
| `motion` | `default` | Presence motion for the floating content: `default` or `none`. |
| `width` | `''` | Content width classes. |
| `trigger-class` | `''` | Additional classes on the trigger button. |
| `content-class` | `''` | Additional classes on the floating content panel. |
| `stimulus` | `null` | Additional bindings from [`stimulus()`](../stimulus-helpers.md), merged with the internal controller on the root. Pass via `:stimulus="..."`. |
| `auto-submit` | `false` | Submit the enclosing auto-submit form when the selection changes; immediate `change` submit by default, `debounced` to debounce. |
| `auto-submit-delay` | `null` | Per-field debounce override when `auto-submit="debounced"` is used. |

## Styling hooks

- `data-slot="multi-select"`
- `data-slot="multi-select-native"`
- `data-slot="multi-select-trigger"`
- `aria-expanded="true|false"`
- `data-multi-select-state="open|closed"` on the trigger
- `data-state="open|closed"` on the floating content
- `data-slot="multi-select-trigger-icon"`
- `data-slot="multi-select-value"`
- `data-slot="multi-select-content"`
- `data-motion="default|none"`
- `data-side="top|right|bottom|left"`
- `data-align="start|center|end"`
- `--anchor-width`
- `--anchor-height`
- `--available-width`
- `--available-height`
- `--transform-origin`
- `data-slot="multi-select-search"`
- `data-slot="multi-select-search-icon"`
- `data-slot="multi-select-list"`
- `data-slot="multi-select-select-all"`
- `data-slot="multi-select-option"`
- `data-slot="multi-select-indicator"`
- `data-slot="multi-select-option-text"`
- `data-slot="multi-select-empty"`
- `data-slot="multi-select-validation"`

`data-side` and `data-align` report the resolved Floating UI placement after any flip. `width` and `content-class` are
applied directly to `data-slot="multi-select-content"`; `trigger-class` is applied to the trigger.

## Controller integrations

Uses the `multi-select` controller, which depends on `@floating-ui/dom` and ships with `_composition.js`, `_floating.js`,
`_form_errors.js`, `_frame_events.js`, `_presence.js`, and `_top_layer.js`. The component search also uses `clear-input`
for its accessible clear button. `auto-submit` is only required when the `auto-submit` prop is used.
