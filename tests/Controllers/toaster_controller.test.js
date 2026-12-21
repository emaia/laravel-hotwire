import { afterEach, beforeEach, expect, mock, test } from "bun:test";

const createCalls = [];
const destroyMock = mock(() => {});
const errorMock = mock(() => {});

const { mountController, mountMultipleControllers } = await import("../../resources/js/helpers/test_stimulus.js");
const { default: ToasterController } = await import(
    "../../resources/js/controllers/toaster_controller.js"
);

// The manager is covered in _toaster.test.js. Here the seam records the options the controller
// derives from its values, and stands in for the instance published on window.
class TestToasterController extends ToasterController {
    connect() {
        this.element.showPopoverCalls = 0;
        this.element.hidePopoverCalls = 0;
        this.element.showPopover = () => {
            this.element.showPopoverCalls += 1;
        };
        this.element.hidePopover = () => {
            this.element.hidePopoverCalls += 1;
        };

        super.connect();
    }

    createToaster(options) {
        createCalls.push(options);

        return { destroy: destroyMock, error: errorMock, element: this.element };
    }
}

class CapturingToasterController extends ToasterController {
    connect() {
        try {
            super.connect();
        } catch (error) {
            this.connectionError = error;
        }
    }
}

let mounted;

beforeEach(() => {
    createCalls.length = 0;
    destroyMock.mockClear();
    errorMock.mockClear();
    if (typeof window !== "undefined") window.toaster = null;
});

afterEach(async () => {
    await mounted?.cleanup();
    mounted = null;
});

// --- Contract ---
//
// A single instance published on window, kept alive across reconnects, exposing destroy(), and the
// container living in the top layer above other overlays.

test.serial("publishes a single instance on window.toaster exposing destroy()", async () => {
    await mount(`<div data-controller="toaster"></div>`);

    expect(window.toaster).toBeDefined();
    expect(typeof window.toaster.destroy).toBe("function");
});

test.serial("creates the instance even when the element id already shadows window.toaster", async () => {
    // An element with id="toaster" is exposed as window.toaster by named access on the Window
    // object, before any controller runs. A truthiness guard would read the div and skip creation.
    await mount(`<div id="toaster" data-controller="toaster"></div>`);

    expect(createCalls).toHaveLength(1);
    expect(typeof window.toaster.destroy).toBe("function");
    expect(window.toaster).not.toBe(mounted.root);
});

test.serial("keeps the same instance across reconnects", async () => {
    await mount(`<div data-controller="toaster"></div>`);

    const first = window.toaster;
    mounted.controller.connect();

    expect(window.toaster).toBe(first);
});

test.serial("idempotent: re-connect skips create when an instance already exists", async () => {
    await mount(`<div data-controller="toaster"></div>`);

    expect(createCalls).toHaveLength(1);

    mounted.controller.connect();

    expect(createCalls).toHaveLength(1);
});

test.serial("recreates the instance when the global toaster was destroyed", async () => {
    await mount(`<div data-controller="toaster"></div>`);
    window.toaster.destroyed = true;
    mounted.controller.connect();

    expect(createCalls).toHaveLength(2);
    expect(window.toaster.destroyed).toBeUndefined();
});

// --- Top layer ---

test.serial("shows the toaster container in the top layer when supported", async () => {
    await mount(`<div data-controller="toaster"></div>`);

    expect(mounted.root.getAttribute("popover")).toBe("manual");
    expect(mounted.root.hasAttribute("data-hotwire-top-layer")).toBe(true);
    expect(mounted.root.showPopoverCalls).toBe(1);
});

test.serial("moves the toaster above newly shown top-layer overlays", async () => {
    await mount(`<div data-controller="toaster"></div>`);

    document.dispatchEvent(new CustomEvent("hotwire:top-layer:show", {
        detail: { element: document.createElement("div") },
    }));

    expect(mounted.root.hidePopoverCalls).toBe(1);
    expect(mounted.root.showPopoverCalls).toBe(2);
});

test.serial("ignores its own top-layer show event", async () => {
    await mount(`<div data-controller="toaster"></div>`);

    document.dispatchEvent(new CustomEvent("hotwire:top-layer:show", {
        detail: { element: mounted.root },
    }));

    expect(mounted.root.hidePopoverCalls ?? 0).toBe(0);
    expect(mounted.root.showPopoverCalls).toBe(1);
});

// --- Options ---

test.serial("derives default options from its values", async () => {
    await mount(`<div data-controller="toaster"></div>`);

    expect(createCalls).toHaveLength(1);
    expect(createCalls[0]).toEqual({
        className: "",
        closeButton: true,
        containerAriaLabel: "",
        duration: 4000,
        expand: false,
        position: "bottom-center",
        visibleToasts: 3,
    });
});

test.serial("passes overridden values through", async () => {
    await mount(`
        <div data-controller="toaster"
             data-toaster-position-value="top-right"
             data-toaster-duration-value="2000"
             data-toaster-close-button-value="false"
             data-toaster-expand-value="true"
             data-toaster-visible-toasts-value="5"
             data-toaster-container-aria-label-value="Alerts"
        ></div>
    `);

    expect(createCalls[0].position).toBe("top-right");
    expect(createCalls[0].duration).toBe(2000);
    expect(createCalls[0].closeButton).toBe(false);
    expect(createCalls[0].expand).toBe(true);
    expect(createCalls[0].visibleToasts).toBe(5);
    expect(createCalls[0].containerAriaLabel).toBe("Alerts");
});


// --- disconnect ---

test.serial("disconnect with autoDisconnect=true destroys toaster and clears reference", async () => {
    await mount(`<div data-controller="toaster" data-toaster-auto-disconnect-value="true"></div>`);

    expect(window.toaster).toBeDefined();
    mounted.controller.disconnect();

    expect(destroyMock).toHaveBeenCalledTimes(1);
    expect(window.toaster).toBeNull();
});

test.serial("disconnect with autoDisconnect=false (default) keeps toaster alive", async () => {
    await mount(`<div data-controller="toaster"></div>`);

    mounted.controller.disconnect();

    expect(destroyMock).not.toHaveBeenCalled();
    expect(window.toaster).toBeDefined();
});

test.serial("disconnecting a non-owner host does not destroy the active manager", async () => {
    mounted = await mountMultipleControllers({ toaster: TestToasterController }, `
        <div id="owner" data-controller="toaster"></div>
        <div id="non-owner" data-controller="toaster" data-toaster-auto-disconnect-value="true"></div>
    `);
    const active = window.toaster;
    const nonOwner = mounted.getController("toaster", document.querySelector("#non-owner"));

    nonOwner.disconnect();

    expect(createCalls).toHaveLength(1);
    expect(destroyMock).not.toHaveBeenCalled();
    expect(window.toaster).toBe(active);
});

test.serial("integrates the controller with the authored template manager", async () => {
    mounted = await mountController("toaster", ToasterController, `
        <div data-controller="toaster">
            ${toasterTemplate()}
        </div>
    `);

    window.toaster.success("Saved", { duration: 0 });

    const toast = mounted.root.querySelector('[data-slot="toast"]');

    expect(toast?.querySelector("[data-toaster-title]").textContent).toBe("Saved");
    expect(mounted.root.querySelector("template").content.querySelector("[data-toaster-title]").textContent).toBe("");

    window.toaster.destroy();
});

test.serial("fails before publishing the manager or entering the top layer without a template", async () => {
    mounted = await mountController(
        "toaster",
        CapturingToasterController,
        '<div data-controller="toaster"></div>',
    );

    expect(mounted.controller.connectionError?.message).toBe(
        'Toaster requires exactly one direct child <template data-toaster-target="template">.',
    );
    expect(window.toaster).toBeUndefined();
    expect(mounted.root.hasAttribute("role")).toBe(false);
    expect(mounted.root.hasAttribute("popover")).toBe(false);
    expect(mounted.root.hasAttribute("data-hotwire-top-layer")).toBe(false);
});

// --- submit failures ---

function failSubmission(form) {
    const formSubmission = {};
    form.dispatchEvent(new CustomEvent("turbo:submit-start", { bubbles: true, detail: { formSubmission } }));
    form.dispatchEvent(new CustomEvent("turbo:submit-end", {
        bubbles: true,
        detail: { formSubmission, success: false, error: new TypeError("Failed to fetch") },
    }));
}

async function mountWithForms(values = "") {
    await mount(`
        <div data-controller="toaster" ${values}>${toasterTemplate()}</div>
        <form id="plain"></form>
        <form id="inline"><div data-controller="submit-failure" hidden></div></form>
    `);
}

test.serial("shows a toast when a form submission gets no answer", async () => {
    await mountWithForms('data-toaster-submit-failures-value="true" data-toaster-submit-failure-title-value="Não foi possível enviar" data-toaster-submit-failure-message-value="Verifique sua conexão."');

    failSubmission(document.getElementById("plain"));
    await new Promise((resolve) => setTimeout(resolve, 0));

    expect(errorMock).toHaveBeenCalledTimes(1);
    expect(errorMock).toHaveBeenCalledWith("Não foi possível enviar", { description: "Verifique sua conexão." });
});

test.serial("leaves forms with a notice of their own to it", async () => {
    await mountWithForms('data-toaster-submit-failures-value="true"');

    failSubmission(document.getElementById("inline"));
    await new Promise((resolve) => setTimeout(resolve, 0));

    expect(errorMock).not.toHaveBeenCalled();
});

test.serial("ignores submissions unless submit failures are turned on", async () => {
    await mountWithForms();

    failSubmission(document.getElementById("plain"));
    await new Promise((resolve) => setTimeout(resolve, 0));

    expect(errorMock).not.toHaveBeenCalled();
});

test.serial("stops reporting after disconnecting", async () => {
    await mountWithForms('data-toaster-submit-failures-value="true"');
    mounted.controller.disconnect();

    failSubmission(document.getElementById("plain"));
    await new Promise((resolve) => setTimeout(resolve, 0));

    expect(errorMock).not.toHaveBeenCalled();
});

async function mount(html) {
    mounted = await mountController("toaster", TestToasterController, html);
}

function toasterTemplate() {
    return `
        <template data-toaster-target="template">
            <div data-toaster-card data-slot="toast">
                <div data-toaster-content data-slot="toast-content">
                    <span data-toaster-icon data-slot="toast-icon" aria-hidden="true"></span>
                    <div data-toaster-body data-slot="toast-body">
                        <div data-toaster-title data-slot="toast-title"></div>
                        <div data-toaster-description data-slot="toast-description"></div>
                    </div>
                    <button data-toaster-close data-slot="toast-close" type="button" aria-label="Close toast"></button>
                </div>
            </div>
        </template>
    `;
}

test.serial("recreates the instance when its viewport left the document", async () => {
    // The manager left behind is still live, so the id guard alone would keep writing into it.
    await mount(`<div data-controller="toaster"></div>`);

    const stale = window.toaster;
    mounted.root.remove();
    mounted.controller.connect();

    expect(destroyMock).toHaveBeenCalledTimes(1);
    expect(createCalls).toHaveLength(2);
    expect(window.toaster).not.toBe(stale);
});

test.serial("keeps the instance while its viewport is still in the document", async () => {
    await mount(`<div data-controller="toaster"></div>`);

    const first = window.toaster;
    mounted.controller.connect();

    expect(destroyMock).not.toHaveBeenCalled();
    expect(window.toaster).toBe(first);
});
