# Keep Focus

Keeps the visitor on the control they were using when a Turbo Frame updates, such as a search field or a filter that
applies as you type. Without it, the focus is lost with the old content and keyboard users start over from the top of
the page.

**Identifier:** `turbo--keep-focus`

Package controllers auto-load from the vendor directory. Run
`php artisan hotwire:controllers turbo/keep-focus` only when you want to publish this controller for customization.

## Usage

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

The control is found in the new content by its `id`, or by its `name` (and `value`, for checkboxes and radios) in the
same form. Fields inside `<hw:form>` need no `id` of their own. On a plain control, set an `id` or a `name`. Links are
not kept: use [Scroll Top](./scroll-top.md) to bring visitors to the new content instead.

When several forms in the frame use the same field name, the form is recognized by its `id`, or by its `action` and its
position among the forms with that `action`. Give the forms a fixed `id` if their number or order can change. An `id` you
set on a field is always respected: if the new content does not have it, the focus is not moved to another field.

If the new content focuses something else, such as the first invalid field, that focus is kept.

## Controls inside a popover

A control inside a closed popover or a collapsed section cannot be focused. Open its container when the focus comes
back, with the `turbo--keep-focus:restore` event:

```blade
<hw:popover id="type-filter" data-action="turbo--keep-focus:restore->popover#open">
    ...
</hw:popover>
```

## Events

| Event                       | Target                          | Description                                                  |
|-----------------------------|---------------------------------|--------------------------------------------------------------|
| `turbo--keep-focus:restore` | The control about to be focused | Bubbles. Call `preventDefault()` to move the focus yourself. |
