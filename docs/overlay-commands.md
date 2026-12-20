# Overlay commands

Open, close or toggle a Modal, Sheet, Drawer, Popover or Dropdown from anywhere on the page by its `id`, without
reaching into its controller. The package uses the platform's [Invoker Commands](https://developer.mozilla.org/docs/Web/API/Invoker_Commands_API):
a button names the overlay with `commandfor` and the command with `command`, and the overlay runs it.

## From a button

```blade
<hw:button command="open" command-for="saved-searches">Saved searches</hw:button>
<hw:button command="toggle" command-for="price-filter">Price</hw:button>
<hw:button command="close" command-for="site-menu">Close menu</hw:button>

<hw:modal id="saved-searches">…</hw:modal>
```

`command` is `open`, `close` or `toggle`, and `command-for` the `id` of the overlay. The button gets `aria-controls`, and
with `open` or `toggle` an `aria-expanded` that follows the overlay as it opens and closes. The button needs no Stimulus attributes, may sit
anywhere on the page, and gets the focus back when the overlay closes.

Plain HTML works the same way:

```html
<button type="button" commandfor="saved-searches" command="--open">Saved searches</button>
```

The package's commands are `--open`, `--close` and `--toggle`. The platform's built-in commands (`show-modal`,
`toggle-popover`) would bypass the overlay's controller, so the package does not handle them. A `command` that starts
with `--` is sent as it is, for elements of the application that listen to their own commands.
For a built-in command on a native `<dialog>` or `[popover]`, write `commandfor` and `command` on the button as in plain
HTML; `hw:button` passes them through unchanged.

### Closing the others first

`command-exclusive` closes the other open dialogs before opening, except the ones the target sits inside:

```blade
<hw:sheet id="site-menu">
    <hw:sheet.content>
        <hw:button command="open" command-for="contact" command-exclusive>Talk to us</hw:button>
    </hw:sheet.content>
</hw:sheet>
```

The menu closes and the contact modal opens with the focus.

## From JavaScript

Dispatch a `CommandEvent` on the overlay's element. `source` is the element the focus returns to:

```js
document.getElementById("saved-searches").dispatchEvent(
    new CommandEvent("command", { command: "--open", source: this.element }),
);
```

## Which element receives commands

The element that carries the overlay's `id` receives commands and carries its state:

| Component | Element with the id |
| --- | --- |
| Modal, Sheet, Drawer, Alert Dialog | The root |
| Popover, Dropdown | The panel (`popover.content`, `dropdown.content`) |

An Alert Dialog opens by intercepting the action it confirms, so it only accepts `--close`, which cancels the action.

## Reading the state

The same element carries `data-state="open|closed"`. Read it instead of reaching for an inner slot:

```js
const open = document.getElementById("saved-searches").dataset.state === "open";
```

Each overlay also announces changes with bubbling events named after its controller: `modal:opened`,
`sheet:closed`, `popover:opened`, `dropdown:closed`, `alert-dialog:opened` and so on. Opening events carry
`detail.trigger`, the element that opened the overlay, so a listener can read data from the button that was used.
Closing events of dialogs carry `detail.source` (see [close event sources](components/frame-or-page.md#close-event-sources)).

## Closing at a breakpoint

`close-when` takes a media query. While it matches, a Modal, Sheet or Drawer stays closed: an open one closes when the
query starts to match, without moving the focus back to a trigger that is likely hidden, and requests to open are
ignored. A mobile menu that becomes an inline menu at wider screens is the typical case:

```blade
<hw:sheet id="site-menu" side="left" close-when="(min-width: 64rem)">…</hw:sheet>
```

## Browser support

Invoker Commands are Baseline since Safari 26.2, Chrome 135 and Firefox 144. The generated controller loader installs a
small fallback for older browsers that turns clicks on `type="button"` buttons with a `--` command into the same
`command` event. Re-run `php artisan hotwire:install` (or `hotwire:check --fix`) after upgrading so the loader includes
it.
