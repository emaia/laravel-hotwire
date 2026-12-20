# Scroll Top

Brings visitors to the top of a Turbo Frame after a link loads new content into it, such as the next page of results.
Without it, they stay at the bottom of the page, where the old list ended. Filters submitted from a form keep the
scroll position.

**Identifier:** `turbo--scroll-top`

Package controllers auto-load from the vendor directory. Run
`php artisan hotwire:controllers turbo/scroll-top` only when you want to publish this controller for customization.

## Usage

```blade
<hw:frame id="results" advance scroll-top>
    ...
    <hw:pagination :paginator="$properties" />
</hw:frame>
```

The page scrolls up to the frame and the focus moves there, so keyboard and screen reader users continue from the new
results. When the top of the frame is already on screen, the page does not move.

To stop at a heading instead of the frame, pass a selector:

```blade
<hw:frame id="results" scroll-top="h1">...</hw:frame>
```

On a plain frame:

```html
<turbo-frame id="results" data-controller="turbo--scroll-top" data-turbo--scroll-top-selector-value="h1">...</turbo-frame>
```

Links elsewhere on the page that target the frame with `data-turbo-frame` count too. Links that open a new tab or
download a file are ignored.

## Sticky headers

Keep the top of the list clear of a sticky header with `scroll-margin-top`:

```css
#results h1 {
    scroll-margin-top: 5rem;
}
```

## Compared with `autoscroll`

Turbo's `autoscroll` attribute scrolls to the frame after every update, including a filter that applies as you type.
Use `scroll-top` when only links should move the page.

## Values

| Value      | Type     | Default | Description                                      |
|------------|----------|---------|--------------------------------------------------|
| `selector` | `String` | `""`    | Element inside the frame to scroll to and focus. |
