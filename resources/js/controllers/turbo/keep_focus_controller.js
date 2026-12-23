// @hotwire-package
import { Controller } from "@hotwired/stimulus";

// How long a control that its container reveals asynchronously (a popover, a details) gets to become focusable.
const REVEAL_TIMEOUT = 500;

// The id <hw:form> generates when the app sets none: "hw-form-page-1" in the page, "hw-form-frame-results-1" in a frame.
const GENERATED_FORM_ID = /^hw-form-.+-\d+$/;

// Re-rendering a frame replaces the control the visitor was using, so the focus falls back to <body>. This remembers
// the focused control before the render and focuses its replacement afterwards, matched by id or, within the same form, by
// name (and value for checkboxes and radios). Links are left out.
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

        const form = element.form ?? null;
        const formId = form?.getAttribute("id");
        // A generated id differs between the page and the frame response, and so do the field ids that start with it.
        const suffix = GENERATED_FORM_ID.test(formId ?? "") && element.id.startsWith(`${formId}-`) ? element.id.slice(formId.length) : null;
        const remembered = { id: element.id, suffix, form: form && this.#describeForm(form) };
        // Any other id was chosen by the app: when it is gone, so is the control.
        if (!element.name || (element.id && !suffix)) return remembered;

        const { name } = element;
        const value = isChoice(element) ? element.value : null;

        return { ...remembered, name, value, index: this.#namesakes(form, name, value).indexOf(element) };
    }

    // The action tells apart forms that repeat field names, such as one per record in a list.
    #describeForm(form) {
        const action = actionPath(form);

        return { id: form.getAttribute("id"), action, index: this.#formsWithAction(action).indexOf(form) };
    }

    #find({ id, suffix, form, name, value, index }) {
        const sameId = id && this.#byId(id);
        if (sameId) return sameId;

        const owner = form && this.#findForm(form);
        if (form && !owner) return null;
        if (name) return this.#namesakes(owner, name, value)[index] ?? null;

        return suffix ? this.#byId(owner.getAttribute("id") + suffix) : null;
    }

    #findForm({ id, action, index }) {
        const sameId = id ? document.getElementById(id) : null;

        return sameId?.matches("form") ? sameId : this.#formsWithAction(action)[index];
    }

    #byId(id) {
        const element = document.getElementById(id);

        return element && this.element.contains(element) ? element : null;
    }

    #formsWithAction(action) {
        return [...this.element.querySelectorAll("form")].filter((form) => actionPath(form) === action);
    }

    #namesakes(form, name, value) {
        return [...this.element.querySelectorAll("[name]")].filter((element) =>
            element.name === name
            && element.type !== "hidden"
            && (element.form ?? null) === form
            && (value === null || element.value === value)
        );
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

// Attributes, not properties: a field named "action" or "id" shadows the form's own property.
function actionPath(form) {
    return (form.getAttribute("action") ?? "").split("?")[0];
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
