# Keep Focus

Keeps the focus on the field in use when a Turbo Frame updates, such as a search that applies as you type. Without it,
the update drops the focus: typing stops and keyboard users start over from the top of the page.

**Identifier:** `turbo--keep-focus`

Package controllers auto-load from the vendor directory. Run
`php artisan hotwire:controllers turbo/keep-focus` only when you want to publish this controller for customization.

## Usage

Add `keep-focus` to the frame:

```blade
<hw:frame id="results" advance keep-focus>
    <hw:form method="GET" :action="route('properties.index')" frame="results" auto-submit>
        <hw:input name="q" type="search" />
        ...
    </hw:form>
    ...
</hw:frame>
```

On a plain frame:

```html
<turbo-frame id="results" data-controller="turbo--keep-focus">...</turbo-frame>
```

Fields inside `<hw:form>` work as they are. Elsewhere, give the field an `id` or a `name`. If the frame repeats a form,
such as one per record, give each form its own `id`.

Links do not keep the focus; use [Scroll Top](./scroll-top.md) for pagination. If the new content focuses something
else, such as the first invalid field, that focus is kept.

## Fields inside a popover

A popover comes back closed after the update. Reopen it to return the focus to a field inside:

```blade
<hw:popover id="type-filter" data-action="turbo--keep-focus:restore->popover#open">
    ...
</hw:popover>
```

## Events

| Event                       | Target                    | Description                                                                    |
|-----------------------------|---------------------------|--------------------------------------------------------------------------------|
| `turbo--keep-focus:restore` | Field about to be focused | Fires before the focus returns. Call `preventDefault()` to handle it yourself. |
