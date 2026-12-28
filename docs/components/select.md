# Select

Select dropdown with auto-derived `id`/`errorKey` from `name`, automatic `old()` merge, ARIA wiring, and optional
placeholder.

## Quick example

```blade
<hw:select name="status" :options="[1 => 'Active', 2 => 'Inactive']" :selected="$status" />
```

## Props

| Prop                | Type                | Default             | Description                                                                                                    |
|---------------------|---------------------|---------------------|----------------------------------------------------------------------------------------------------------------|
| `name`              | `string\|null`      | —                   | Pass-through. Drives `id` and `errorKey` if those aren't set                                                   |
| `id`                | `string\|null`      | derived from `name` | Override the auto-derived id                                                                                   |
| `options`           | `array`             | `[]`                | `[value => label]` pairs                                                                                       |
| `disabled-options`  | `array`             | `[]`                | Values to mark as unavailable on individual options. See [Disabled options](#disabled-options).                |
| `selected`          | `mixed`             | `null`              | Selected value (or array when `multiple` — see [Multiple](#multiple)), merged with `old($errorKey, $selected)` |
| `errorKey`          | `string\|null`      | derived from `name` | Override for arrays where HTML `name` ≠ validation key                                                         |
| `old`               | `bool`              | `true`              | Disable `old()` auto-merge                                                                                     |
| `placeholder`       | `string\|null`      | `null`              | Placeholder option as the first item (re-selectable)                                                           |
| `nullable`          | `bool`              | `false`             | Render an empty first option even without a placeholder string                                                 |
| `auto-submit`       | `bool\|string`      | `false`             | Add auto-submit wiring; selects default to immediate `change` submit                                           |
| `auto-submit-delay` | `int\|string\|null` | `null`              | Per-field debounce override when `auto-submit="debounced"` is used                                             |
| `class`             | `string`            | `""`                | Merged on `<select>`                                                                                           |

Any other HTML attribute (`disabled`, `multiple`, `data-*`, `aria-*`) passes through. `multiple` changes how `selected`
is interpreted — see [Multiple](#multiple).

## Auto-derivation

Same convention as `<hw:input>`:

```blade
<hw:select name="variables[0][status]" :options="[...]" />
{{-- id="variables-0-status", errorKey="variables.0.status" --}}
```

## Placeholder

```blade
<hw:select name="status" :options="$statuses" placeholder="Select a status..." />
```

Renders a re-selectable `<option value="" selected>` as the first item. When a `selected` value is provided, the
placeholder is rendered without `selected`. Users can return to the placeholder after making a selection — ideal for
optional fields.

## Nullable

```blade
<hw:select name="status" :options="$statuses" :nullable="true" />
```

When no `placeholder` string is provided, renders an empty `<option value=""></option>` so no option is pre-selected.
Combine with `placeholder` for a labeled empty choice:

```blade
<hw:select name="status" :options="$statuses" :nullable="true" placeholder="No status" />
```

## Disabled options

Pass values from the keys of `options`. The component compares their submitted string values, so `0` matches
`"0"` and `"01"` stays distinct from `1`. The empty value stays available, including a placeholder or nullable choice.

```blade
<hw:select name="plan" :options="$plans" :selected="$plan" :disabled-options="[0, 3]" nullable />
```

As usual, old input takes precedence over `selected` unless you pass `:old="false"`. A selected value that becomes
unavailable stays selected and disabled so users can see their previous choice. Browsers skip disabled options
when submitting the form, even with `multiple`. Validate the allowed values on the server.

### Dependent limits

Render both controls in the same Turbo Frame. Return the frame from the GET route after each change so both
lists reflect the new limits. Here `$prices` is keyed by integer amounts and `$min` and `$max` are validated
integers or `null`. Equal limits are allowed.

```blade
<hw:frame id="price-range">
    <hw:form method="get" action="/prices" frame="price-range" auto-submit>
        <hw:select name="min" aria-label="Minimum" placeholder="Any minimum" auto-submit
            :options="$prices" :selected="$min"
            :disabled-options="array_filter(array_keys($prices), fn ($n) => $max !== null && $n > $max)" />
        <hw:select name="max" aria-label="Maximum" placeholder="Any maximum" auto-submit
            :options="$prices" :selected="$max"
            :disabled-options="array_filter(array_keys($prices), fn ($n) => $min !== null && $n < $min)" />
    </hw:form>
</hw:frame>
```

## Multiple

```blade
<hw:select name="ids[]" :options="$users" :selected="[1, 3]" multiple />
```

When `multiple` is set, `selected` accepts an array and each matching option gets the `selected` attribute. The
placeholder and nullable options are skipped (they don't apply to multi-select). Remember to use `name="ids[]"` —
without `[]`, PHP only receives the last selected value.

`old()` integrates naturally: after a validation redirect, the previously selected values are restored from the flashed
array.

## Inheriting from `<hw:field>`

```blade
<hw:field name="status" label="Status" required>
    <hw:select :options="[1 => 'Active', 2 => 'Inactive']" />
</hw:field>
```

## Auto-submit

Select controls submit immediately by default:

```blade
<hw:form method="get" action="/items" auto-submit>
    <hw:select name="category" :options="$categories" auto-submit />
</hw:form>
```

To debounce a select, make the mode explicit:

```blade
<hw:select name="category" :options="$categories" auto-submit="debounced" auto-submit-delay="500" />
```

## Controller integrations

`auto-submit` is only required when the `auto-submit` prop is used.

## Styling hooks

The component exposes stable `data-slot` hooks for preset and application CSS:

- `data-slot="select-wrapper"`
- `data-slot="select"`
- `data-slot="select-icon"`
