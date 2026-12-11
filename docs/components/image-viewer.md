# Image Viewer

Open image links in a viewer with zoom, pan, touch gestures and keyboard navigation. Add thumbnails, side arrows,
rotation, flip and original downloads as needed.

## Quick example

```blade
<hw:image-viewer label="Product photos">
    <a href="/photos/original.jpg" data-turbo="false">
        <img src="/photos/thumbnail.jpg" alt="Rear panel of the camera">
    </a>
</hw:image-viewer>
```

Put your image links in the default slot and style the gallery layout in your application. Keep real links so the
originals remain accessible without JavaScript. The component does not fetch a JSON gallery or generate thumbnails.

For asynchronously generated thumbnails, compose the [Lazy Image component](lazy-image.md#image-viewer) with a
stable image key and an original link. The viewer can open the original while the thumbnail is pending.

## Props

| Prop | Default | Description |
| --- | --- | --- |
| `id` | generated | Stable component root id |
| `label` | `Image viewer` | Accessible name for the viewer |
| `download` | `false` | Include an original download link |
| `loop` | `false` | Wrap previous/next navigation |
| `thumbnails` | `false` | Show a thumbnail strip inside the open viewer |
| `arrows` | `false` | Move previous/next controls from the toolbar to the sides of the image area |
| `rotate` | `false` | Show controls for 90° left/right rotation |
| `flip` | `false` | Show horizontal/vertical mirror controls |
| `size` | `default` | Use `full` for an edge-to-edge viewer; `default` retains the windowed presentation |
| `motion` | `default` | Use preset animations, or `none` to disable them |
| `labels` | English labels | Override individual control labels and status messages; see [Labels](#labels) |
| `stimulus` | `null` | Additional Stimulus attributes on the root |

Other attributes, including `class`, apply to the root. The internal `data-image-viewer-*` namespace is protected.
There is no controller override prop; compose application controllers and the viewer's events instead.

## Image metadata

Attributes belong to each source `<img>`, not the wrapper.

| Attribute | Purpose |
| --- | --- |
| `data-original` | Full image URL; falls back to the enclosing link, then the declared image `src` |
| `data-image-key` | Unique stable key for images updated or reordered by Turbo; an image `id` can also supply the key |
| `alt` | Accessible description of the displayed image |
| `data-caption` | Plain-text caption; falls back to `alt`, never interpreted as HTML |
| `data-download-url` | Optional download endpoint; otherwise uses the original URL |
| `data-download-name` | Suggested filename; the server/browser may override it |

Use `data-caption=""` to omit a caption while keeping a descriptive `alt`.
For responsive thumbnails, set the original link or `data-original` explicitly: the full image does not inherit
`srcset`/`sizes`, and the fallback uses the declared `src`, not the browser's responsive candidate.

Only HTTP(S), blob and image data URLs are accepted. Set `crossorigin` and `referrerpolicy` on the source `<img>`
when the original requires them. Protect private media on the server.

## Configure a gallery

```blade
<hw:image-viewer label="Product photos" thumbnails arrows loop rotate flip download>
    @foreach ($photos as $photo)
        <a href="{{ $photo->original_url }}" data-turbo="false">
            <img src="{{ $photo->thumbnail_url }}"
                 data-original="{{ $photo->original_url }}"
                 data-image-key="{{ $photo->id }}"
                 data-caption="{{ $photo->caption }}"
                 alt="{{ $photo->description }}">
        </a>
    @endforeach
</hw:image-viewer>
```

Enable only the controls your gallery needs. `thumbnails` reuses the source images in a navigation strip;
`arrows` moves previous/next controls out of the toolbar, and `loop` wraps navigation at either end.
For large collections, paginate or limit the source gallery: thumbnail buttons are not virtualized.

Rotation and flip only change the displayed view; they do not edit files or affect downloads.

## Full viewport presentation

```blade
<hw:image-viewer size="full" thumbnails download>
    <a href="/photos/original.jpg"><img src="/photos/thumbnail.jpg" alt="Product"></a>
</hw:image-viewer>
```

Use `size="full"` to fill the browser viewport, or omit it for a windowed viewer. This is not native browser fullscreen.
For devices with notches or home indicators, use `viewport-fit=cover` in your page's viewport meta tag; the viewer
respects the safe areas.

Touch screens use the full viewport at either size, with zoom and orientation controls under **More controls**.

## Labels

Pass `label` for the viewer's accessible name and `labels` to translate individual controls and messages.
Unspecified labels keep their English defaults.

```blade
<hw:image-viewer
    label="Fotos do produto"
    thumbnails
    :labels="[
        'reset' => __('Ajustar imagem'),
        'zoom' => __('Nível de zoom'),
        'close' => __('Fechar'),
        'thumbnail' => __('Ver imagem :index de :total'),
    ]"
>
    <a href="/photos/original.jpg"><img src="/photos/thumbnail.jpg" alt="Produto"></a>
</hw:image-viewer>
```

Available keys: `previous`, `next`, `zoomIn`, `zoomOut`, `zoom`, `reset`, `rotateLeft`, `rotateRight`,
`flipHorizontal`, `flipVertical`, `close`, `download`, `loading`, `error`, `viewport`, `controls`, `tools`,
`thumbnails` and `thumbnail`.

`reset` names both the fit button and the selector's Fit option. Use `:index` and `:total` in `thumbnail`;
the image's `alt` is appended to that label.

## Turbo updates

Update the source gallery with your normal Blade and Turbo rendering. Give each image a unique, stable `data-image-key`
(as in the gallery example) and keep the component's `id` stable across replacements. No manual refresh call is needed.

## Download

Enable `download` to offer the original file, not the zoomed or rotated view. Set `data-download-url` on the source
image for a separate download route, and `data-download-name` for a suggested filename.

For private media, use an authorized endpoint returning `Content-Disposition: attachment`. Cross-origin URLs may
ignore the HTML download attribute; browser CORS and download restrictions still apply.

## Events

Listen on the wrapper using an application controller:

```blade
<hw:image-viewer
    data-controller="gallery"
    data-action="image-viewer:changed->gallery#track"
>
    <a href="/photos/original.jpg"><img src="/photos/thumbnail.jpg" alt="Product"></a>
</hw:image-viewer>
```

| Event | `event.detail` |
| --- | --- |
| `image-viewer:opened` | — |
| `image-viewer:changed` | `{ index, image }` after a successful load; `index` is zero-based and `image` is the source `<img>` |
| `image-viewer:closed` | — |

## Styling hooks

- `data-slot="image-viewer"`: component root.
- `data-slot="image-viewer-source"`: application gallery.
- `data-slot="image-viewer-overlay"`: overlay root, with `data-state="open|closed"`.
- `data-slot="image-viewer-backdrop"`: backdrop.
- `data-slot="image-viewer-dialog"`: viewer panel; `data-size="default|full"` selects its presentation and `data-controls="hidden"` marks controls hidden by a tap.
- `data-slot="image-viewer-stage"`: structural container for the viewport and optional side arrows.
- `data-slot="image-viewer-arrow"`: previous/next side buttons, distinguished by `data-side="previous|next"`.
- `data-slot="image-viewer-toolbar"`: controls group.
- `data-slot="image-viewer-actions"`: toolbar actions.
- `data-slot="image-viewer-button"`: navigation, zoom, reset, download and close controls; native `disabled` where applicable.
- `data-slot="image-viewer-tools"`: zoom and orientation controls, with `data-state="open|closed"`.
- `data-slot="image-viewer-tools-trigger"`: **More controls** disclosure button shown only on touch screens, with `aria-expanded`.
- `data-slot="image-viewer-counter"`: selection count.
- `data-slot="image-viewer-zoom"`: native zoom percentage selector with Fit and current intermediate scale.
- `data-slot="image-viewer-zoom-control"`: zoom selector wrapper.
- `data-slot="image-viewer-zoom-value"`: current percentage on touch screens.
- `data-slot="image-viewer-caption"`: text caption.
- `data-slot="image-viewer-status"`: loading/error feedback, controlled by `hidden`.
- `data-slot="image-viewer-loading-icon"`: decorative loading spinner.
- `data-slot="image-viewer-error-icon"`: decorative unavailable-image icon.
- `data-slot="image-viewer-viewport"`: image interaction area, with `data-pan-state="ready|dragging"` when panning is available.
- `data-slot="image-viewer-image"`: displayed image.
- `data-slot="image-viewer-icon"`: control icon.
- `data-slot="image-viewer-thumbnails"`: optional horizontally scrollable strip.
- `data-slot="image-viewer-thumbnail"`: native selection button; `aria-current="true"` marks the selected image.
- `data-slot="image-viewer-thumbnail-image"`: image inside a thumbnail button.

Use these selectors for [preset overrides](../theming.md). For example:

```css
[data-slot="image-viewer-arrow"] {
    --image-viewer-arrow-inset: 1rem;
}

[data-slot="image-viewer-image"] {
    --image-viewer-transform-duration: 200ms;
    --image-viewer-fade-duration: 150ms;
}
```

The duration properties accept `ms` or `s`; use `0ms` to disable an effect. Use `motion="none"` to disable all
viewer animations. Leave the displayed image's dimensions and transforms to the controller.

## Limitations

The viewer is image-only. Video, inline mode, automatic slideshows, magnifier and native browser fullscreen are not supported.
