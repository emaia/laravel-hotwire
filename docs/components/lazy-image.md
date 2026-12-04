# Lazy Image

Show an image whose URL becomes available after the page renders, such as a thumbnail generated in a queue. The
component reserves space for the image and shows an unavailable state if it cannot load within the retry budget. The
image only appears with JavaScript enabled.

```blade
<hw:lazy-image
    :src="$photo->thumbnail_url"
    :alt="$photo->description"
    width="160"
    height="120"
    fit="cover"
/>
```

## Props

| Prop | Default | Description |
| --- | --- | --- |
| `src` | required | Relative or HTTP(S) URL of the image to request. |
| `alt` | required | Image description. Pass `alt=""` for a decorative image. |
| `width`, `height` | omitted | Positive pixel dimensions, supplied together. They set the image's intrinsic dimensions and the wrapper's reserved aspect ratio. |
| `fit` | `contain` | Fit the whole image inside the box, or use `cover` to fill it with cropping. |
| `interval` | `3000` | Milliseconds between a failed attempt and the next one. |
| `max-attempts` | `20` | Total attempts, including the first. |
| `timeout` | `60000` | Total waiting time in milliseconds, including retries, stalled requests and decoding. |
| `image-attributes` | `[]` | `id`, `class` and application `data-*` attributes for the `<img>`. Image source, sizing and internal attributes are managed by the component. |
| `labels` | English messages | Override `loading` and `unavailable` independently. `unavailable` also supplies the live announcement. |
| `stimulus` | `null` | Additional Stimulus attributes on the root. |

Regular attributes such as `class`, `style` and `id` go on the wrapper. Set the gallery column, trigger or wrapper
width in the application. `width` and `height` reserve the same proportion in all three states; the box follows
the available width. Give shrink-to-fit containers (such as some dropdown content) an explicit width. Without
dimensions, the image uses its normal aspect ratio in flow when it arrives, so the wrapper can change height.

## Loading and unavailable slots

Use `loading` to replace the whole placeholder, including the default [Spinner](spinner.md). Use `unavailable` for
the terminal state. Give custom content meaningful text when it conveys status.

```blade
<hw:lazy-image :src="$thumbnailUrl" alt="Photo of the site" width="160" height="120"
    :labels="['unavailable' => __('Thumbnail unavailable')]">
    <x-slot:loading>
        <hw:spinner aria-hidden="true" />
        <span>{{ __('Generating thumbnail…') }}</span>
    </x-slot:loading>
    <x-slot:unavailable>
        <span>{{ __('Check back later') }}</span>
    </x-slot:unavailable>
</hw:lazy-image>
```

The default Spinner is decorative and uses the shared opacity pulse under reduced motion. It only displays while
polling is active. The status region announces terminal failure politely; individual retries are silent.

## Image Viewer

Keep a stable key on the source image and the original URL on the opening link (or in `data-original` on the image).
Provide an accessible name for the link even while the thumbnail is hidden. Keep status slots non-interactive
inside a link.

```blade
<hw:image-viewer label="Site photos" thumbnails>
    <a href="{{ $photo->original_url }}" aria-label="{{ __('Enlarge photo') }}" data-turbo="false">
        <hw:lazy-image
            :src="$photo->thumbnail_url"
            :alt="$photo->description"
            width="160"
            height="120"
            fit="cover"
            :image-attributes="['data-image-key' => 'photo-'.$photo->id]"
        />
    </a>
</hw:image-viewer>
```

The source image is registered before its thumbnail arrives. The viewer ignores images in the two status slots.
When the thumbnail becomes ready, the same key and original URL keep the selection, opening control and zoom.
The component requests only `src`; the viewer requests an original when a person opens or selects a photo.

## States, events and requests

The root exposes `data-state="loading|ready|unavailable"`. Events bubble from the root after it enters a terminal
state:

| Event | `detail` |
| --- | --- |
| `lazy-image:ready` | `{ src, image }`, where `image` is the decoded `<img>` now in the component. |
| `lazy-image:unavailable` | `{ src, reason }`, with `attempts-exhausted`, `timeout`, or `invalid-source` if the URL was edited to an unsupported value in the DOM. |

A new `src` supersedes the old request. Disconnect cancels work; reconnecting the same element restarts interrupted
work and keeps a result that was already ready or unavailable. When the page refreshes with a Turbo morph, a ready
image stays in place and an unavailable one tries again, so refreshing the page once the thumbnail is generated
shows it.

The component retries the same URL and puts the successfully decoded request node in the page. It neither
cache-busts the URL nor assigns a second `src` to display the result. Configure pending responses to allow retries
(for example, a `404` with `Cache-Control: no-store`). The optional Image Viewer strip uses separate `<img>` nodes
and follows the browser's own caching policy for those thumbnails. For responsive `<picture>` sources, use the
[standalone controller](../controllers/lazy-image.md#with-responsive-sources).

## Styling hooks

- `data-slot="lazy-image"`: wrapper, with `data-state`, `data-fit` and `data-sized` when dimensions are supplied.
- `data-slot="lazy-image-image"`: the source image.
- `data-slot="lazy-image-loading"` and `data-slot="lazy-image-unavailable"`: the two status surfaces.
- `data-slot="lazy-image-announcement"`: visually hidden status region.
