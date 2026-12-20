// @hotwire-package
// Public open/close/toggle commands for overlays, delivered through the platform's Invoker Commands.

const COMMANDS = new Set(["--open", "--close", "--toggle"]);
const EXCLUSIVE = "data-command-exclusive";
// Internal: open dialogs that are neither the target nor around it close themselves.
const EXCLUSIVE_OPEN_EVENT = "hotwire:overlay-exclusive-open";
const installedDocuments = new WeakSet();

/**
 * Run the package's commands sent to an overlay's identified element: `--open`, `--close` and `--toggle`.
 *
 * The browser delivers `command` events from `<button commandfor="id" command="--open">`, and application code can
 * dispatch a `CommandEvent` itself. `event.source` is the element that asked, which the overlay returns focus to. A
 * source marked `data-command-exclusive` closes the other open dialogs first. `commands` narrows the accepted commands
 * for an overlay that cannot run all three. Returns the listener's cleanup.
 */
export function listenForCommands(element, { open, close, isOpen, commands = COMMANDS }) {
    const accepted = new Set(commands);
    const run = (event) => {
        const command = event.command;
        if (!COMMANDS.has(command) || !accepted.has(command)) return;

        const source = event.source ?? null;
        const opening = command === "--open" || (command === "--toggle" && !isOpen());
        if (!opening) {
            close(source);
            return;
        }

        if (source?.hasAttribute?.(EXCLUSIVE)) {
            element.ownerDocument.dispatchEvent(new CustomEvent(EXCLUSIVE_OPEN_EVENT, { detail: { element } }));
        }
        open(source);
    };

    element.addEventListener("command", run);

    return () => element.removeEventListener("command", run);
}

/** Tell whether a click landed on a button that commands `element`, which an outside-click dismissal must ignore. */
export function isInvokerOf(target, element) {
    const invoker = target?.closest?.("[commandfor]");

    return Boolean(element?.id && invoker?.getAttribute("commandfor") === element.id);
}

/** Reflect an overlay's state on the buttons that open or toggle it through its id. */
export function syncInvokers(element, open) {
    if (!element?.id || !element.isConnected) return;

    for (const invoker of element.ownerDocument.querySelectorAll("[commandfor][aria-expanded]")) {
        if (invoker.getAttribute("commandfor") === element.id) invoker.setAttribute("aria-expanded", String(open));
    }
}

/**
 * Deliver custom `--` commands in browsers without Invoker Commands, so `commandfor` buttons behave the same.
 *
 * Only the package's custom commands are covered, not the API's built-in ones, and only for `type="button"` buttons,
 * which is what `hw:button` renders for `opens`, `closes` and `toggles`.
 */
export function installCommands(document) {
    if (installedDocuments.has(document)) return;
    installedDocuments.add(document);

    const view = document.defaultView;
    if (!view || "commandForElement" in view.HTMLButtonElement.prototype) return;

    document.addEventListener("click", (event) => {
        if (event.defaultPrevented) return;

        const button = event.target?.closest?.("button[commandfor][command]");
        if (!button || button.disabled || button.type !== "button") return;

        const command = button.getAttribute("command");
        const target = document.getElementById(button.getAttribute("commandfor"));
        if (!command.startsWith("--") || !target) return;

        const commandEvent = new view.Event("command", { cancelable: true });
        Object.defineProperties(commandEvent, {
            command: { value: command },
            source: { value: button },
        });
        target.dispatchEvent(commandEvent);
    });
}
