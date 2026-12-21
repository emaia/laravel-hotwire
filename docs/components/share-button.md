# Share Button

A button that shares a link. On phones and in browsers with a share sheet, it opens the device's sheet, where the user
picks an app or a contact. Elsewhere it copies the link and confirms it, like the [Copy Button](copy-button.md): the icon
turns into a check, the tooltip says "Link copied", and screen readers hear the same message. No application
JavaScript is needed.

```blade
<hw:share-button :url="route('properties.show', $property)" :title="$property->title" />
```

Closing the share sheet without choosing an app does nothing. If the share sheet cannot open, for instance because the
browser blocks it, the button copies the link instead. A relative `url`, such as `/houses/42`, is shared and copied as
a full address.

## Button with text

Put text inside the component when the button should say what it does. The text names the button, so `label` is not
needed:

```blade
<hw:share-button :url="$url" :title="$property->title" variant="outline">Share</hw:share-button>
```

## The page itself

Without `url`, the button shares the address of the page at the moment of the click, including filters and other
changes to the URL made after the page loaded:

```blade
<hw:share-button title="Houses for rent in Campinas" />
```

## Props

| Prop | Default | Description |
| --- | --- | --- |
| `url` | Page address | Link to share. |
| `title` | — | Title offered to the app the link is shared with. |
| `text` | — | Message offered with the link, such as "Look at this house". |
| `label` | `"Share"` | Accessible name and hover text of an icon-only button. |
| `labels` | English messages | Override `copied`, shown and announced when the link is copied. |
| `duration` | `2000` | Milliseconds the check icon and the "Link copied" message last. |
| `variant` | `ghost` | Any [Button](button.md) variant. |
| `size` | `icon`, or `default` with text | Any [Button](button.md) size. |
| `tooltip-side`, `tooltip-align` | `top`, `center` | Where the tooltip appears. |
| `stimulus` | `null` | Additional Stimulus attributes on the wrapper. |

Regular attributes such as `id` and `class` go on the wrapper around the button.

The share sheet and the clipboard need the page to be served over HTTPS or from `localhost`.

## Events

| Event | When |
| --- | --- |
| `copy-to-clipboard:shared` | The user shared the link from the share sheet. |
| `copy-to-clipboard:copied` | The link was copied where there is no share sheet. |

```blade
<hw:share-button :url="$url" data-action="copy-to-clipboard:shared->analytics#shared" />
```

## Styling hooks

The button is a regular [Button](button.md) and the tooltip a regular [Tooltip](tooltip.md), so their styles apply.

- `data-slot="share-button"`: inline wrapper around the button and the announcement.
- `data-slot="share-button-icon"`: the icon that turns into a check.
- `data-slot="share-button-status"`: visually hidden status region read by screen readers.
