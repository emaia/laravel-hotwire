---
name: laravel-hotwire-forms
description: >-
  Build forms with Laravel Hotwire using {!! '<'.config('hotwire.prefix', 'hw').':form>' !!},
  {!! '<'.config('hotwire.prefix', 'hw').':field>' !!} and form controls, validation error wiring, auto-submit filters,
  conditional fields, repeated field groups, file uploads, and forms inside Turbo Frames and modals.
---
@php
    $prefix = config('hotwire.prefix', 'hw');
    $component = static fn (string $name): string => "<{$prefix}:{$name}>";
    $open = static fn (string $name, string $attributes = ''): string => "<{$prefix}:{$name}".($attributes === '' ? '' : " {$attributes}").'>';
    $close = static fn (string $name): string => "</{$prefix}:{$name}>";
    $self = static fn (string $name, string $attributes = ''): string => "<{$prefix}:{$name}".($attributes === '' ? '' : " {$attributes}").' />';
@endphp
# Laravel Hotwire Forms

## When to use

Load this skill for forms, validation errors, fields and controls, search/filter forms, conditional fields, uploads, or a
form rendered inside a Turbo Frame or overlay. For general Frame/Stream response design, also load
`laravel-hotwire-turbo-workflows`.

## Non-negotiables

- Prefer `{!! $component('form') !!}` and `{!! $component('field') !!}` over raw forms with repeated CSRF, method
  spoofing, labels and error markup.
- Do not add CSRF or method fields inside `{!! $component('form') !!}`. It emits CSRF for non-GET requests and method
  spoofing for PUT, PATCH and DELETE.
- Activate built-in form behavior with props such as `auto-submit`, not hand-written internal controller attributes.
  Active controllers protect their `data-{identifier}-*` namespace from conflicting attributes.
- Package styling comes from presets and semantic `data-slot` hooks. Do not assume package-authored utility classes.

## The field contract

`{!! $component('field') !!}` owns a field name and shares it with nested controls. The control inherits `name`, derives
its HTML `id` and Laravel error key, restores old input, and emits `aria-invalid` and `aria-describedby` when validation
fails. `{!! $component('field.error') !!}` reads the same error bag and stays in the DOM as a stable ARIA target.

```blade
{!! $open('field', 'name="email" label="Email" description="Use your work email." required') !!}
    {!! $self('input', 'type="email" autocomplete="email"') !!}
{!! $close('field') !!}
```

Do not repeat the inherited name unless the control intentionally submits under another name:

```blade
{{-- Wrong: the field and control contracts can diverge. --}}
{!! $open('field', 'name="email" label="Email"') !!}
    {!! $self('input', 'name="profile_email"') !!}
{!! $close('field') !!}

{{-- Right: inherit name, id and error key. --}}
{!! $open('field', 'name="email" label="Email"') !!}
    {!! $self('input') !!}
{!! $close('field') !!}
```

Derivation is deterministic: `items[0][name]` becomes id `items-0-name` and error key `items.0.name`; `address.street`
becomes id `address-street` and keeps error key `address.street`; a trailing `[]` is removed for identity. Use explicit
`id` or `error-key` only when the submitted name and UI/validation identity must differ.

For a manual layout, disable the automatic error and render primitives explicitly:

```blade
{!! $open('field', 'name="email" :error="false"') !!}
    {!! $open('field.label') !!}Email{!! $close('field.label') !!}
    {!! $self('input', 'type="email"') !!}
    {!! $open('field.description') !!}Use your work email.{!! $close('field.description') !!}
    {!! $self('field.error') !!}
{!! $close('field') !!}
```

## Choosing a control

Use the smallest control matching the submitted value:

| Need | Component |
| --- | --- |
| One boolean submitted by a native input | `{!! $component('checkbox') !!}` |
| Several related boolean values | `{!! $component('checkbox-group') !!}` |
| Pressed UI state or toolbar choice | `{!! $component('toggle') !!}` / `{!! $component('toggle-group') !!}` |
| Accessible on/off control | `{!! $component('switch') !!}` |
| One native option | `{!! $component('select') !!}` |
| Searchable multiple options | `{!! $component('multi-select') !!}` |
| Native file selection/current file | `{!! $component('file') !!}` |
| Upload pipeline, progress and previews | `{!! $component('file-upload') !!}` |
| Plain multiline text | `{!! $component('textarea') !!}` |
| Tiptap-backed rich content | `{!! $component('rich-text') !!}` |

Read [the full control matrix](references/controls.md) before choosing between similar controls.

## Form-level behavior

These props compose on one `{!! $component('form') !!}` root:

| Prop | Purpose |
| --- | --- |
| `auto-submit`, `auto-submit-delay` | Submit opted-in controls, with a form-level debounce |
| `unsaved-changes` | Confirm navigation away from dirty forms |
| `error-scroll` | Find and reveal the first `aria-invalid` control after a failed render |
| `clean-query-params` | Remove empty fields from GET query strings |
| `conditional-fields`, `state` | Drive dependent fields and server-render their initial visibility |
| `track-frame-src` | Preserve the GET URL that rendered a frame-hosted form |
| `frame` | Set the Turbo Frame submission target; model objects resolve through `dom_id()` |
| `enctype` | Set native encoding, including `multipart/form-data` for uploads |

Text inputs, textareas and sliders default to debounced auto-submit. Selects, checkboxes, switches and toggles default to
immediate submit. `auto-submit="debounced"` forces debounce on a discrete control. A control's `auto-submit` requires an
ancestor form with `auto-submit`.

## Filter forms

```blade
{!! $open('form', 'action="/items" method="get" auto-submit clean-query-params frame="results"') !!}
    {!! $self('input', 'type="search" name="q" placeholder="Search" auto-submit') !!}
    {!! $self('select', 'name="category" :options="$categories" nullable auto-submit') !!}
{!! $close('form') !!}

<turbo-frame id="results">
    ...
</turbo-frame>
```

## Validation and errors

Use normal Laravel validation. A Turbo form mutation must return a redirect on success/failure or HTML with an error
status such as 422; do not return a successful 200 HTML response to a failed POST and expect Turbo to render it.

```blade
{!! $open('form', 'action="/posts" method="post" error-scroll') !!}
    {!! $open('field', 'name="title" label="Title" required') !!}
        {!! $self('input') !!}
    {!! $close('field') !!}
    {!! $open('button', 'type="submit"') !!}Save{!! $close('button') !!}
{!! $close('form') !!}
```

## Submit feedback

Give a submit button `busy` to show a spinner while its form submits, instead of hand-writing `form-busy:` classes. A
leading `data-icon="inline-start"` icon is replaced by the spinner and the label stays; otherwise the content hides in
place. It also works for a submitter outside its form (`form="id"`). A form submitted without a button, such as an
auto-submitting field, marks no button: place a spinner with `busy-when="form"` instead.

```blade
{!! $open('button', 'type="submit" busy') !!}Save{!! $close('button') !!}
{!! $self('spinner', 'busy-when="form"') !!}
```

Turbo shows nothing when a submission gets no answer it can render (no network, an error response without a page).
Turn on `submit-failures` on the layout's `{!! $component('toaster') !!}` to report that for every form, instead of
handling `turbo:submit-end` by hand. Place `{!! $self('form.failure') !!}` inside a form whose notice should sit next to
its button; that form then shows it instead of the toast.

## Multistep forms

Give each step its own GET page and POST action inside one stable Frame. Add `advance` when step navigation should push
URLs into browser history, so Back can revisit earlier steps and refresh preserves the current step URL. Validate only
the current step, persist its validated data in the session, then redirect to the next GET page; the Frame follows that
redirect automatically.

```php
use Illuminate\Support\Facades\Validator;

$validator = Validator::make($request->all(), [
    'email' => ['required', 'email'],
]);

if ($validator->fails()) {
    return redirect()->route('registration.contact')
        ->withErrors($validator)
        ->withInput();
}

session()->put('registration.contact', $validator->validated());

return redirect()->route('registration.address');
```

The explicit failure redirect above is appropriate for manual validation. For `FormRequest`-based steps, use
`track-frame-src` with `TurboFormRequest` as described under Frames and modals below, so failures return to the GET URL
that rendered the current step.

Use session state as the value prop when rendering a step again:

```blade
{!! $open('frame', 'id="registration" advance') !!}
    {!! $open('form', 'action="/registration/contact" method="post"') !!}
        {!! $self('input', 'name="email" :value="session(\'registration.contact.email\')"') !!}
        {!! $open('button', 'type="submit"') !!}Continue{!! $close('button') !!}
    {!! $close('form') !!}
{!! $close('frame') !!}
```

After a validation failure, `old($errorKey, $value)` automatically wins over the session-backed value prop, so the
user's attempted input needs no separate merge logic.

After the final POST successfully persists the complete record, clear the wizard namespace before redirecting away:

```php
session()->forget('registration');

return redirect()->route('registration.complete');
```

## Frames and modals

When a frame's form GET URL differs from its mutation URL, add `track-frame-src` and extend
`Emaia\LaravelHotwireTurbo\Http\Requests\TurboFormRequest`. It validates the source and redirects failed validation back
to the URL that can render the matching frame. Use `frame="id"` when the form must submit into a specific frame.
For a failure raised after the rules pass, such as a stale version, catch the `ValidationException` and rethrow
`$request->withValidationRedirect($exception)` so it reaches the same frame instead of the previous page.

```blade
{!! $open('modal', 'id="post-modal-shell" frame="post-modal"') !!}
    {!! $open('modal.title') !!}Edit post{!! $close('modal.title') !!}
{!! $close('modal') !!}

{!! $open('frame-or-page', 'frame="post-modal" layout="dashboard"') !!}
    {!! $open('form', 'action="/posts/1" method="patch" track-frame-src') !!}
        {!! $open('field', 'name="title" label="Title"') !!}
            {!! $self('input') !!}
        {!! $close('field') !!}
        {!! $open('button', 'type="submit"') !!}Save{!! $close('button') !!}
    {!! $close('form') !!}
{!! $close('frame-or-page') !!}
```

Close the submitting opening with `turbo_stream()->closeOverlay($request->overlayOrigin())`, guarding null when the
action also serves page requests. Pass a root id such as `closeOverlay('settings-dialog')` only for static markup that
is not loaded through a Frame. No marker controller is needed.

## Conditional fields

`state` is the first-render fallback; Laravel `old()` input wins after validation. Disabled hidden controls are not
submitted.

```blade
{!! $open('form', 'action="/feedback" method="post" conditional-fields :state="$feedback"') !!}
    {!! $open('field', 'name="reason" label="Reason"') !!}
        {!! $self('select', ':options="$reasons"') !!}
    {!! $close('field') !!}

    {!! $open('conditional-field', 'when="reason=other"') !!}
        {!! $open('field', 'name="other_reason" label="Other reason"') !!}
            {!! $self('input') !!}
        {!! $close('field') !!}
    {!! $close('conditional-field') !!}
{!! $close('form') !!}
```

## Repeated field groups

Use `{!! $component('repeater') !!}` for a list of field groups the user adds, removes and reorders. Render the existing
items with their keys and one template item with `__INDEX__` in place of the key. Items keep their keys when moved, so
errors and `old()` stay matched; read the list on the server with `array_values()`.

```blade
{!! $open('repeater', 'name="links" :max="10"') !!}
    {!! $open('repeater.list') !!}
        @@foreach (old('links', $links) as $index => $link)
            {!! $open('repeater.item', ':index="$index"') !!}
                @@include('links._fields')
            {!! $close('repeater.item') !!}
        @@endforeach
    {!! $close('repeater.list') !!}
    {!! $open('repeater.template') !!}
        {!! $open('repeater.item') !!}
            @@include('links._fields', ['index' => '__INDEX__', 'link' => []])
        {!! $close('repeater.item') !!}
    {!! $close('repeater.template') !!}
    {!! $open('repeater.add') !!}Add link{!! $close('repeater.add') !!}
{!! $close('repeater') !!}
```

Put `{!! $self('repeater.move', 'direction="up"') !!}`, `{!! $self('repeater.move', 'direction="down"') !!}` and
`{!! $self('repeater.remove') !!}` inside the item partial.

## File uploads

Use `{!! $component('file') !!}` for a native file control and `{!! $component('file-upload') !!}` for a managed upload
pipeline. File values cannot be restored with `old()`: `file-preserve` retains the browser `FileList` across failed Turbo
submissions, while `reset-files` clears it after successful submissions.

```blade
{!! $open('form', 'action="/documents" method="post" enctype="multipart/form-data"') !!}
    {!! $open('field', 'name="documents" label="Documents"') !!}
        {!! $self('file', 'multiple') !!}
    {!! $close('field') !!}
    {!! $open('button', 'type="submit"') !!}Upload{!! $close('button') !!}
{!! $close('form') !!}
```

## Verify

Run `php artisan hotwire:docs form --component`, `php artisan hotwire:docs field --component` for exact contracts, then
run `php artisan hotwire:check`.

## See also

- `laravel-hotwire-turbo-workflows` for response selection, Streams and morph reconciliation.
- `laravel-hotwire-ui-development` for overlays and preset styling.
- `laravel-hotwire-stimulus-controllers` for custom behaviors beyond component props.
