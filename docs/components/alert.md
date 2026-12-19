# Alert

Inline feedback block for status messages, warnings and contextual notices.

## Usage

```blade
<hw:alert>
    <hw:alert.icon>
        <hw:icon name="info" aria-hidden="true" />
    </hw:alert.icon>
    <hw:alert.title>Heads up</hw:alert.title>
    <hw:alert.description>
        You can add components to your app using the installer.
    </hw:alert.description>
</hw:alert>

<hw:alert variant="destructive">
    <hw:alert.title>Upload failed</hw:alert.title>
    <hw:alert.description>The file could not be processed.</hw:alert.description>
    <hw:alert.action>
        <hw:button variant="outline" size="sm">Retry</hw:button>
    </hw:alert.action>
</hw:alert>

<hw:alert variant="warning">
    <hw:alert.title>Scheduled maintenance</hw:alert.title>
    <hw:alert.description>
        Deployments will be paused for a few minutes tonight.
    </hw:alert.description>
</hw:alert>
```

## Announcements

The alert renders `role="alert"`, which screen readers announce at once, interrupting what they were reading. Use it for
problems that need attention now. For confirmations and other updates that can wait, pass `role="status"`, which is
announced politely:

```blade
<hw:alert role="status">
    <hw:alert.title>Changes saved</hw:alert.title>
</hw:alert>
```

## Props

| Prop | Default | Description |
| --- | --- | --- |
| `variant` | `default` | `default`, `destructive`, `success`, `warning` or `info`. Bloom colours the status variants with its `--success`, `--warning` and `--info` tokens; Nova, which has no status colours, renders them like `default`. |

## Components

| Component | Element | Slot |
| --- | --- | --- |
| `alert` | `div` with `role="alert"` (overridable) | `alert` |
| `alert.icon` | `span` | `alert-icon` |
| `alert.title` | `div` | `alert-title` |
| `alert.description` | `div` | `alert-description` |
| `alert.action` | `div` | `alert-action` |

## Styling hooks

- `data-slot="alert"`
- `data-variant="default|destructive|success|warning|info"`
- `data-slot="alert-icon"`
- `data-slot="alert-title"`
- `data-slot="alert-description"`
- `data-slot="alert-action"`

`alert.icon` owns the Alert layout role, so packaged and third-party icons need no manual `data-slot`. The wrapper does
not hide its contents from assistive technology; add `aria-hidden="true"` to a decorative icon, or give a meaningful
graphic its own accessible name.
