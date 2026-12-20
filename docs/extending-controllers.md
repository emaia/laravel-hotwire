# Extending controllers

Since `0.32.0`, package controllers auto-load from the vendor directory — your app no longer needs to publish a controller to use it. When you want to *extend* a vendor controller (e.g. build a `gallery` controller on top of the package's `carousel`), there are three paths:

## Option A — Use the `@hotwire` Vite alias (recommended)

`hotwire:install` adds a `@hotwire` alias to your `vite.config.{ts,mjs,js}` pointing at `vendor/emaia/laravel-hotwire/resources/js/controllers/`. Use it from your own controllers:

```js
// resources/js/controllers/gallery_controller.js
import CarouselController from "@hotwire/carousel_controller.js";

export default class extends CarouselController {
    static targets = [...CarouselController.targets, "caption"];

    onSelect(index) {
        super.onSelect(index);
        this.captionTarget.textContent = `Slide ${index + 1}`;
    }
}
```

In your view:

```blade
<div data-controller="gallery">
    ...
</div>
```

Both controllers stay loaded:

- `data-controller="carousel"` continues to resolve to the vendor implementation (auto-loaded).
- `data-controller="gallery"` resolves to your local controller, which extends the vendor's class.

The vendor's `carousel` is the single source of truth — when the package updates, your `gallery` inherits the fix without a manual sync.

## Option B — Fork the parent controller

When you want to *modify* the parent (not extend), use the publish command:

```bash
php artisan hotwire:controllers carousel
```

This copies the vendor's file into `resources/js/controllers/carousel_controller.js`. Your local file then shadows the vendor's via the loader's registration order (`{...packageControllers, ...userControllers}` — user wins).

Edit the local file directly. If you remove the `// @hotwire-package` marker on the first line, `hotwire:check --fix` will leave it alone going forward (status reports as `diverged (user-owned)` instead of `outdated`).

Use this option when extending isn't enough — when you need to change the parent's behaviour for the *same* `data-controller` identifier rather than a new one.

## Option C — Vendor-relative import (no install / no fork)

If `hotwire:install` couldn't auto-add the Vite alias (custom `vite.config.js` shape), you can either paste the snippet the command printed, or import via the vendor-relative path:

```js
// resources/js/controllers/gallery_controller.js
import CarouselController from "../../../vendor/emaia/laravel-hotwire/resources/js/controllers/carousel_controller.js";

export default class extends CarouselController {
    // ...
}
```

Works without any config change. The downsides are ergonomic — the path is verbose, doesn't survive a non-standard `vendor-dir` in `composer.json`, and IDE auto-import won't suggest it.

## Importing shared helpers

The same alias works for the shared helper modules that live alongside the controllers:

```js
import { createOverlay } from "@hotwire/_overlay.js";
import { FocusTrap } from "@hotwire/_focus_trap.js";
import { attachMorphRecovery } from "@hotwire/_turbo_morph_recovery.js";
```

When you extend a vendor controller without forking, you typically don't need to import its helpers directly — they're already loaded as part of the parent class. Import them yourself only when you're composing a *new* controller from scratch and want to reuse the package's primitives.

> The alias resolves to `vendor/emaia/laravel-hotwire/resources/js/controllers/` specifically. Files outside that folder (e.g. `resources/js/helpers/test_stimulus.js` or `resources/js/hotwire/stimulus.js`) are package-internal and aren't exposed via `@hotwire`; import via a vendor-relative path if you genuinely need one of them.

## Events

Package controllers announce public events as `identifier:event`, in kebab-case, through Stimulus `this.dispatch()`:
`clear-input:cleared`, `multi-select:change`. They bubble from the controller element or from the target the event
concerns, and each controller's page lists them under **Events**. Listen with a Stimulus action
(`data-action="clear-input:cleared->auto-submit#submit"`) or `addEventListener`.

A few events are dispatched directly instead: `money-input:change` fires on the input without bubbling, and
`color-scheme:change` fires on `window`. Listen for them where their pages say they fire.

A subclass registered under another identifier dispatches under that identifier unless the parent fixes the prefix;
`rich-text` fixes it so `rich-text:*` keeps its name for any subclass.

Controllers that change a form value also dispatch the native `input` or `change` event a browser would, so native
listeners — `auto-submit`, conditional fields, the application's own handlers — keep working.

Requests go the other way through the platform's `command` event: an overlay runs `--open`, `--close` and `--toggle`
sent by a `commandfor` button or a `CommandEvent` (see [overlay commands](overlay-commands.md)). Commands are the
public way to ask a component to act; future components extend the same channel with their own `--` commands instead
of new event names.

Events in the `hotwire:` namespace (`hotwire:overlay-close`, `hotwire:focus-return`, `hotwire:top-layer:show`)
coordinate package controllers with each other. They are internal and may change in any release; do not dispatch or
listen to them from application code.
