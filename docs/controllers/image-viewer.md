# Image Viewer

Enhance image links with zoom, pan and gallery navigation. Use the [Image Viewer component](../components/image-viewer.md)
for ready-to-use markup, configuration and examples.

**Identifier:** `image-viewer`.

## Values

| Value | Type | Default | Description |
| --- | --- | --- | --- |
| `loop` | Boolean | `false` | Wrap previous/next navigation |

## Actions

| Action | Description |
| --- | --- |
| `previous`, `next` | Select the adjacent image |
| `zoomIn`, `zoomOut` | Zoom around the viewport center |
| `changeZoom` | Apply the native zoom selector's percentage or Fit value |
| `selectThumbnail` | Select the image identified by the thumbnail button's `index` action parameter |
| `toggleTools` | Expand or collapse the zoom and orientation controls |
| `reset` | Fit the current orientation without upscaling or clearing rotation/flips |
| `rotateLeft`, `rotateRight` | Rotate the displayed image 90° in the requested direction |
| `flipHorizontal`, `flipVertical` | Mirror the displayed image across the corresponding screen axis |
| `close` | Close the viewer and return focus |

Use `data-action="image-viewer#next"` and the corresponding action names on controls inside the viewer.
Source clicks, keyboard shortcuts, gestures and Turbo updates are connected automatically.

## Markup contract

Use the Blade component for the supported presentation. When using the controller directly, provide the same
server-rendered anatomy: `source`, `overlay`, `backdrop`, `dialog`, `viewport`, `image`, `caption`, `counter`, `loading`,
and `error` targets. Optional targets are `previous`, `next`, `zoomIn`, `zoomOut`, `reset`, `zoomLabel`, `zoomSelect`,
`rotateLeft`, `rotateRight`, `flipHorizontal`, `flipVertical`, `download`, `tools` and `toolsToggle`.

Keep the source gallery separate from the viewer's presentation. For each image's URLs, caption, download metadata
and stable key, use the [source image attributes](../components/image-viewer.md#image-metadata).

- Start the overlay with `hidden inert` and the displayed image with `hidden` and no `src`.
- Give the dialog `role="dialog"`, `aria-modal="true"`, an accessible name and `tabindex="-1"`.
- Give loading and error messages `role="status"`; keep them outside the displayed image's busy region.
- Reuse the component's `data-slot` attributes to apply the package's structural CSS and preset styling.

An optional `zoomSelect` target offers `fit`, numeric natural-scale values (`1` = 100%) and a disabled `current` option
for intermediate values. The `fit` option can carry a translated `data-label`.
Rotation and flip controls use their matching action/target names. Use ordinary buttons, not `aria-pressed` toggles.
Side arrows reuse `previous`/`next` targets and actions outside the gesture viewport, without duplicating toolbar controls.

For collapsible touch controls, wrap zoom and orientation buttons in `tools` and add a `toolsToggle` button with
`data-action="image-viewer#toggleTools"`, `aria-expanded="false"` and `aria-controls` naming the group.
Use `zoomLabel` to display the current percentage.

Optional thumbnail navigation uses a `thumbnails` target and a `thumbnailTemplate` target. Supply both together:
the list is controller-owned and starts empty; the template contains one native button with an image,
`data-action="image-viewer#selectThumbnail"` and a translated `data-label` with `:index`/`:total` placeholders.
Place the caption before this strip. See the component view for the complete target and slot structure.

The controller does not generate a toolbar or accept HTML render callbacks.

## Events

| Event | Detail |
| --- | --- |
| `image-viewer:opened` | — |
| `image-viewer:changed` | `{ index, image }` after successful load; zero-based index and source `<img>` |
| `image-viewer:closed` | — |

Events bubble from the wrapper. See the [component example](../components/image-viewer.md#events) for wiring an application controller.
