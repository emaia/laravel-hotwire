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
