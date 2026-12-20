# Loading State

Marks a Turbo Frame with `data-loading` while it loads new content, so the current list can be dimmed until the new
one appears.

**Identifier:** `turbo--loading-state`

Package controllers auto-load from the vendor directory. Run
`php artisan hotwire:controllers turbo/loading-state` only when you want to publish this controller for customization.

## Usage

```blade
<hw:frame id="results" advance loading-state>
    <div class="transition-opacity in-data-loading:pointer-events-none in-data-loading:opacity-50">
        ...
    </div>
</hw:frame>
```

Or in CSS:

```css
#results[data-loading] .results-list {
    opacity: 0.5;
}
```

The mark stays until the new content is on the page, so the list does not blink, including in frames that update the
URL with `advance` or `replace`. It is removed when the request fails, and a page restored from the browser history never
comes back dimmed.

Prefer `data-loading` to Turbo's `busy` and `aria-busy` attributes for this styling: they end before the new content
shows.
