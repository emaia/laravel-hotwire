# Translations

Components render their built-in interface text in the application locale: pagination controls, close buttons,
loading labels, the Rich Text toolbar, Multi Select and File Upload messages, and the accessible names of controls that
show only an icon. The package ships English (`en`) and Brazilian Portuguese (`pt_BR`); other locales fall back to
`APP_FALLBACK_LOCALE`.

The text lives in two translation files under the `hotwire` namespace:

| File | Keys |
| --- | --- |
| `ui.php` | `hotwire::ui.pagination.previous`, `hotwire::ui.modal.close`, `hotwire::ui.rich_text.bold`… |
| `validation.php` | `hotwire::validation.rich_text.required`… (see [Rich Text](components/rich-text.md#server-side-content-validation)) |

## Accessible labels

To change a single label, add its full translation key to the app's `lang/<locale>.json`. For example, add this
entry to `lang/pt_BR.json` to change what a screen reader announces for the Sheet close button.

```json
{
    "hotwire::ui.sheet.close": "Fechar painel"
}
```

Laravel checks the active locale's JSON file before looking up the key in the package's PHP files. Use the
full key even when the default label is in English. You can leave the package views and translations unpublished.

| Control | Translation keys |
| --- | --- |
| Sheet and Modal close buttons | `hotwire::ui.sheet.close`, `hotwire::ui.modal.close` |
| Toaster region and close button | `hotwire::ui.toast.label`, `hotwire::ui.toast.close` |
| Input clear button | `hotwire::ui.input.clear` |
| Spinner status | `hotwire::ui.spinner` |
| Rich Text toolbar and buttons | `hotwire::ui.rich_text.toolbar`, `hotwire::ui.rich_text.bold`, `hotwire::ui.rich_text.italic` |
| File Upload picker | `hotwire::ui.file_upload.idle`, `hotwire::ui.file_upload.idle_multiple` |
| File Upload actions | `hotwire::ui.file_upload.remove_file`, `hotwire::ui.file_upload.clear_all`, `hotwire::ui.file_upload.retry` |
| Image Viewer close button and thumbnails | `hotwire::ui.image_viewer.close`, `hotwire::ui.image_viewer.thumbnail` |
| Carousel navigation | `hotwire::ui.carousel.previous`, `hotwire::ui.carousel.next`, `hotwire::ui.carousel.go_to_slide`, `hotwire::ui.carousel.go_to_group` |

Keep placeholders such as `:index` and `:total` in the translated text. The controllers fill them in when they
create carousel dots and image thumbnails. See [the English translation file](../resources/lang/en/ui.php) for
the full list of keys and placeholders.

## Changing the text or adding a locale

Publish the files and edit them, or add a folder for another locale with the same structure:

```bash
php artisan vendor:publish --tag=hotwire-translations
```

```php
// lang/vendor/hotwire/es/ui.php
return [
    'pagination' => [
        'previous' => 'Anterior',
        'next' => 'Siguiente',
    ],
];
```

Laravel merges a published file over the package's, so it only needs the keys it changes.

## Props still win

A prop the view passes is the application's own text and is rendered as given:

```blade
<hw:pagination :paginator="$users" previous-label="Back" :next-label="null" />
```

Props keep their English text as the documented default. A prop left at that default, or passed with exactly that
text, is translated; `null` and empty strings keep their documented meaning, such as an icon-only control.
