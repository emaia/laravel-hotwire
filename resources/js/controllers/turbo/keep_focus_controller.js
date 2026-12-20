// @hotwire-package
import { Controller } from "@hotwired/stimulus";

// How long a control that its container reveals asynchronously (a popover, a details) gets to become focusable.
const REVEAL_TIMEOUT = 500;

// Re-rendering a frame replaces the control the visitor was using, so the focus falls back to <body>. This remembers
// the focused control before the render and focuses its replacement afterwards, matched by id or by name (and value for
// checkboxes and radios). Links are left out.
export default class extends Controller {
    connect() {
        this.onBeforeRender = (event) => {
            if (event.target === this.element) this.remembered = this.#describe(document.activeElement);
        };
        this.onRender = (event) => {
            if (event.target !== this.element) return;
            // Let Stimulus connect the new controllers first, so a container can react to the restore event.
            this.frame = requestAnimationFrame(() => this.#restore());
        };
        this.element.addEventListener("turbo:before-frame-render", this.onBeforeRender);
        this.element.addEventListener("turbo:frame-render", this.onRender);
    }

    disconnect() {
        this.element.removeEventListener("turbo:before-frame-render", this.onBeforeRender);
        this.element.removeEventListener("turbo:frame-render", this.onRender);
        cancelAnimationFrame(this.frame);
        this.remembered = null;
    }

    #describe(element) {
        if (!element || element === document.body || !this.element.contains(element)) return null;
        // A link loads other content; the new content, not the link's twin, should take the focus (see scroll-top).
        if (element.matches("a[href]")) return null;
        if (element.id) return { id: element.id };
        if (!element.name) return null;

        return { name: element.name, value: isChoice(element) ? element.value : null };
    }

    #find({ id, name, value }) {
        if (id) {
            const element = document.getElementById(id);

            return element && this.element.contains(element) ? element : null;
        }

        return [...this.element.querySelectorAll("[name]")].find((element) =>
            element.name === name && (value === null || element.value === value)
        ) ?? null;
    }

    #restore() {
        const remembered = this.remembered;
        this.remembered = null;
        // Something else took the focus already: a morph kept the control, or the new content asked for it.
        if (!remembered || !focusIsFree()) return;

        const control = this.#find(remembered);
        if (!control || control.disabled) return;

        // A container that hides the control (a closed popover, a details) can open itself here.
        const event = this.dispatch("restore", { target: control });
        if (event.defaultPrevented) return;

        const deadline = performance.now() + REVEAL_TIMEOUT;
        const attempt = () => {
            if (!control.isConnected || !focusIsFree()) return;
            if (isFocusable(control)) return control.focus({ preventScroll: true });
            if (performance.now() < deadline) this.frame = requestAnimationFrame(attempt);
        };
        attempt();
    }
}

function isChoice(element) {
    return element.type === "checkbox" || element.type === "radio";
}

function focusIsFree() {
    const active = document.activeElement;

    return !active || active === document.body;
}

function isFocusable(element) {
    if (element.closest("[inert]")) return false;
    if (typeof element.checkVisibility === "function") return element.checkVisibility({ visibilityProperty: true });

    return element.getClientRects().length > 0;
}
