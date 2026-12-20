import { afterEach, beforeEach, expect, mock, test } from "bun:test";
import { Window } from "happy-dom";

import { createOverlay } from "../../resources/js/controllers/_overlay.js";

let overlay;
let testWindow;

beforeEach(() => {
    testWindow = new Window({ url: "http://localhost" });
    globalThis.window = testWindow;
    globalThis.document = testWindow.document;
    globalThis.CustomEvent = testWindow.CustomEvent;
    globalThis.Element = testWindow.Element;
    globalThis.KeyboardEvent = testWindow.KeyboardEvent;
    globalThis.MouseEvent = testWindow.MouseEvent;
    globalThis.getComputedStyle = testWindow.getComputedStyle.bind(testWindow);
    globalThis.requestAnimationFrame = (callback) => {
        callback();
        return 1;
    };
    globalThis.cancelAnimationFrame = () => {};
});

afterEach(() => {
    overlay?.cleanup();
    overlay = null;
    delete globalThis.CSS;
    testWindow.close();
});

test("close keeps the overlay present and hidden from assistive technology until descendant motion settles", async () => {
    const motion = fakeAnimation();
    const { modal, backdrop, dialog } = elements();
    const onClose = mock(() => {});
    dialog.getAnimations = () => modal.dataset.state === "closed" ? [motion.animation] : [];
    overlay = createOverlay(null, options({ modal, backdrop, dialog, onClose }));

    await overlay.open();
    const closing = overlay.close();
    await tick();

    expect(overlay.isClosing).toBe(true);
    expect(modal.dataset.state).toBe("closed");
    expect(modal.hidden).toBe(false);
    expect(modal.hasAttribute("inert")).toBe(false);
    expect(modal.getAttribute("aria-hidden")).toBe("true");
    expect(onClose).not.toHaveBeenCalled();

    motion.finish();

    expect(await closing).toBe(true);
    expect(modal.hidden).toBe(true);
    expect(onClose).toHaveBeenCalledTimes(1);
});

test("reopening during exit prevents stale teardown", async () => {
    const motion = fakeAnimation();
    const { modal, backdrop, dialog } = elements();
    const onClose = mock(() => {});
    dialog.getAnimations = () => modal.dataset.state === "closed" ? [motion.animation] : [];
    overlay = createOverlay(null, options({ modal, backdrop, dialog, onClose }));

    await overlay.open();
    const closing = overlay.close();

    expect(modal.dispatchEvent(morphAttributeEvent("data-state"))).toBe(false);
    expect(modal.dispatchEvent(morphAttributeEvent("hidden"))).toBe(false);

    const reopening = overlay.open();

    expect(await reopening).toBe(true);
    expect(await closing).toBe(false);

    motion.finish();
    await tick();

    expect(overlay.isOpen).toBe(true);
    expect(modal.dataset.state).toBe("open");
    expect(modal.hidden).toBe(false);
    expect(modal.hasAttribute("inert")).toBe(false);
    expect(document.body.classList.contains("overflow-hidden")).toBe(true);
    expect(onClose).not.toHaveBeenCalled();
});

test("motion none closes immediately without inspecting descendant animations", async () => {
    const { modal, backdrop, dialog } = elements();
    let inspected = false;
    modal.dataset.motion = "none";
    dialog.getAnimations = () => {
        inspected = true;
        return [];
    };
    overlay = createOverlay(null, options({ modal, backdrop, dialog }));

    await overlay.open();
    inspected = false;

    expect(await overlay.close()).toBe(true);
    expect(modal.hidden).toBe(true);
    expect(inspected).toBe(false);
});

test("composing Escape does not close the overlay", async () => {
    const { modal, backdrop, dialog } = elements();
    overlay = createOverlay(null, options({ modal, backdrop, dialog }));
    await overlay.open();

    const event = new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true });
    Object.defineProperty(event, "isComposing", { value: true });
    dialog.dispatchEvent(event);

    expect(event.defaultPrevented).toBe(false);
    expect(overlay.isOpen).toBe(true);
});

test("capture-phase Escape yields to an enhanced nonempty search without consuming the key", async () => {
    const { modal, backdrop, dialog } = elements();
    dialog.innerHTML = `<span data-controller="application-search">
        <input type="search" data-hotwire-escape-clear value="Trees">
    </span>`;
    overlay = createOverlay(null, options({ modal, backdrop, dialog, escapeCapture: true, stopEscapePropagation: true }));
    await overlay.open();
    const input = dialog.querySelector("input");
    const event = new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true });
    input.dispatchEvent(event);

    expect(overlay.isOpen).toBe(true);
    expect(event.defaultPrevented).toBe(false);
});

for (const state of ["empty", "readonly", "disabled", "no-capability", "text", "textarea", "outside"]) {
    test(`capture-phase Escape still closes when the search is ${state}`, async () => {
        const { modal, backdrop, dialog } = elements();
        dialog.innerHTML = `<span>
            ${state === "textarea" ? '<textarea data-hotwire-escape-clear>Trees</textarea>' : '<input type="search" data-clear-input-filled data-hotwire-escape-clear value="Trees">'}
        </span>`;
        const input = dialog.querySelector("input, textarea");
        if (state === "empty") input.value = "";
        if (["readonly", "disabled"].includes(state)) input.setAttribute(state, "");
        if (state === "no-capability") input.removeAttribute("data-hotwire-escape-clear");
        if (state === "text") input.type = "text";
        if (state === "outside") document.body.append(input.parentElement);
        overlay = createOverlay(null, options({ modal, backdrop, dialog, escapeCapture: true, stopEscapePropagation: true }));
        await overlay.open();
        input.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true }));

        expect(overlay.isOpen).toBe(false);
    });
}

test("an overlay that has never opened is not the top overlay", () => {
    const { modal, backdrop, dialog } = elements();
    overlay = createOverlay(null, options({ modal, backdrop, dialog }));

    expect(overlay.isTop).toBe(false);
});

test("reduced motion closes immediately without inspecting descendant animations", async () => {
    const { modal, backdrop, dialog } = elements();
    let inspected = false;
    window.matchMedia = (query) => ({ matches: query === "(prefers-reduced-motion: reduce)" });
    dialog.getAnimations = () => {
        inspected = true;
        return [];
    };
    overlay = createOverlay(null, options({ modal, backdrop, dialog }));

    await overlay.open();
    inspected = false;

    expect(await overlay.close()).toBe(true);
    expect(modal.hidden).toBe(true);
    expect(inspected).toBe(false);
});

test("a custom state attribute preserves the sidebar desktop state", async () => {
    const { modal, backdrop, dialog } = elements();
    modal.dataset.state = "expanded";
    modal.dataset.mobileState = "closed";
    overlay = createOverlay(null, options({
        modal,
        backdrop,
        dialog,
        stateAttribute: "mobileState",
    }));

    await overlay.open();

    expect(modal.dataset.state).toBe("expanded");
    expect(modal.dataset.mobileState).toBe("open");

    expect(await overlay.close()).toBe(true);
    expect(modal.dataset.state).toBe("expanded");
    expect(modal.dataset.mobileState).toBe("closed");
});

test("Turbo morphs cannot overwrite managed presence attributes", async () => {
    const { modal, backdrop, dialog } = elements();
    overlay = createOverlay(null, options({ modal, backdrop, dialog }));

    await overlay.open();

    for (const attributeName of ["data-state", "data-presence", "hidden", "inert", "aria-hidden"]) {
        const event = morphAttributeEvent(attributeName);

        expect(modal.dispatchEvent(event)).toBe(false);
        expect(event.defaultPrevented).toBe(true);
    }

    const motionEvent = morphAttributeEvent("data-motion");
    expect(modal.dispatchEvent(motionEvent)).toBe(true);
    expect(motionEvent.defaultPrevented).toBe(false);

    const descendant = dialog.querySelector("button");
    expect(descendant.dispatchEvent(morphAttributeEvent("hidden"))).toBe(true);
});

test("Turbo morphs cannot strip the state mirrored onto the moving parts", async () => {
    const { modal, backdrop, dialog } = elements();
    overlay = createOverlay(null, options({ modal, backdrop, dialog }));

    await overlay.close();

    for (const part of [backdrop, dialog]) {
        for (const attributeName of ["data-state", "data-motion", "data-presence"]) {
            expect(part.dispatchEvent(morphAttributeEvent(attributeName, "remove"))).toBe(false);
        }

        expect(part.dispatchEvent(morphAttributeEvent("class"))).toBe(true);
        expect(part.dispatchEvent(morphAttributeEvent("aria-hidden"))).toBe(true);
    }

    overlay.cleanup();
    overlay = null;

    expect(dialog.dispatchEvent(morphAttributeEvent("data-state", "remove"))).toBe(true);
});

test("mirrors the state onto the identified root and keeps it through morphs", async () => {
    const { modal, backdrop, dialog } = elements();
    const root = document.createElement("div");
    root.id = "saved-searches";
    modal.replaceWith(root);
    root.append(modal);
    overlay = createOverlay(null, options({ modal, backdrop, dialog, stateMirrors: [root] }));

    expect(root.dataset.state).toBe("closed");

    await overlay.open();

    expect(root.dataset.state).toBe("open");
    expect(root.hasAttribute("data-presence")).toBe(false);
    expect(root.hasAttribute("data-motion")).toBe(false);
    expect(root.dispatchEvent(morphAttributeEvent("data-state", "remove"))).toBe(false);
    expect(root.dispatchEvent(morphAttributeEvent("data-motion", "remove"))).toBe(true);

    await overlay.close();

    expect(root.dataset.state).toBe("closed");
});

test("closes when another overlay opens exclusively, unless one contains the other", async () => {
    const { modal, backdrop, dialog } = elements();
    const requestClose = mock(() => {});
    overlay = createOverlay(null, options({ modal, backdrop, dialog, requestClose }));
    const exclusive = (element) => document.dispatchEvent(
        new CustomEvent("hotwire:overlay-exclusive-open", { detail: { element } }),
    );
    const nested = document.createElement("div");
    dialog.append(nested);
    const elsewhere = document.createElement("div");
    document.body.append(elsewhere);

    exclusive(elsewhere);
    expect(requestClose).not.toHaveBeenCalled();

    await overlay.open();
    exclusive(nested);
    expect(requestClose).not.toHaveBeenCalled();

    exclusive(elsewhere);
    expect(requestClose).toHaveBeenCalledTimes(1);
});

test("Turbo morph protection follows a custom state attribute", () => {
    const { modal, backdrop, dialog } = elements();
    overlay = createOverlay(null, options({
        modal,
        backdrop,
        dialog,
        stateAttribute: "mobileState",
    }));

    expect(modal.dispatchEvent(morphAttributeEvent("data-mobile-state"))).toBe(false);
    expect(modal.dispatchEvent(morphAttributeEvent("data-state"))).toBe(true);
});

test("cleanup releases managed presence attributes to future morphs", () => {
    const { modal, backdrop, dialog } = elements();
    overlay = createOverlay(null, options({ modal, backdrop, dialog }));

    expect(modal.dispatchEvent(morphAttributeEvent("hidden"))).toBe(false);

    overlay.cleanup();
    overlay = null;

    expect(modal.dispatchEvent(morphAttributeEvent("hidden"))).toBe(true);
});

test("Turbo morphs preserve top-layer attributes only while the overlay is shown", async () => {
    const { modal, backdrop, dialog } = elements();
    modal.showPopover = () => {};
    modal.hidePopover = () => {};
    overlay = createOverlay(null, options({ modal, backdrop, dialog }));

    expect(modal.dispatchEvent(morphAttributeEvent("popover"))).toBe(true);

    await overlay.open();

    for (const attributeName of ["popover", "data-hotwire-top-layer", "data-hotwire-top-layer-popover"]) {
        expect(modal.dispatchEvent(morphAttributeEvent(attributeName))).toBe(false);
    }

    await overlay.close();

    expect(modal.dispatchEvent(morphAttributeEvent("popover"))).toBe(true);
});

test("scroll locking preserves body classes that predate the overlay", async () => {
    const { modal, backdrop, dialog } = elements();
    document.body.classList.add("overflow-hidden");
    overlay = createOverlay(null, options({ modal, backdrop, dialog }));

    await overlay.open();
    await overlay.close();

    expect(document.body.classList.contains("overflow-hidden")).toBe(true);
});

test("focus return can reopen without leaving desired state and DOM out of sync", async () => {
    const { modal, backdrop, dialog, trigger } = elements();
    overlay = createOverlay(null, options({ modal, backdrop, dialog }));
    let reopening = null;

    await overlay.open();
    dialog.querySelector("button").focus();
    trigger.addEventListener("focus", () => {
        reopening = overlay.open();
    }, { once: true });

    const closing = overlay.close();

    expect(await closing).toBe(false);
    expect(await reopening).toBe(true);
    expect(overlay.isOpen).toBe(true);
    expect(overlay.phase).toBe("open");
    expect(modal.dataset.state).toBe("open");
    expect(modal.hidden).toBe(false);
    expect(modal.hasAttribute("inert")).toBe(false);
    expect(document.body.classList.contains("overflow-hidden")).toBe(true);
});

test("applies initial focus once for each logical open", async () => {
    const { modal, backdrop, dialog, trigger } = elements();
    modal.setAttribute("role", "dialog");
    modal.tabIndex = -1;
    const focus = modal.focus.bind(modal);
    const focusSpy = mock((focusOptions) => focus(focusOptions));
    modal.focus = focusSpy;
    overlay = createOverlay(
        null,
        options({
            modal,
            backdrop,
            dialog,
            initialFocus: "auto",
            initialFocusFallback: () => modal,
            getTriggerElement: () => trigger,
        }),
    );

    await overlay.open();
    expect(focusSpy).toHaveBeenCalledTimes(1);

    await overlay.close();
    await overlay.open();

    expect(focusSpy).toHaveBeenCalledTimes(2);
});

test("resuming a parent trap does not reapply its initial focus", async () => {
    const parent = elements();
    parent.modal.setAttribute("role", "dialog");
    parent.modal.tabIndex = -1;
    const focus = parent.modal.focus.bind(parent.modal);
    const focusSpy = mock((focusOptions) => focus(focusOptions));
    parent.modal.focus = focusSpy;
    const childTrigger = document.createElement("button");
    parent.dialog.appendChild(childTrigger);
    overlay = createOverlay(
        null,
        options({
            modal: parent.modal,
            backdrop: parent.backdrop,
            dialog: parent.dialog,
            initialFocus: "auto",
            initialFocusFallback: () => parent.modal,
            getTriggerElement: () => parent.trigger,
        }),
    );
    const child = elements();
    child.modal.setAttribute("role", "dialog");
    child.modal.tabIndex = -1;
    const childOverlay = createOverlay(
        null,
        options({
            modal: child.modal,
            backdrop: child.backdrop,
            dialog: child.dialog,
            initialFocus: "dialog",
            getTriggerElement: () => childTrigger,
        }),
    );

    await overlay.open();
    childTrigger.focus();
    await childOverlay.open();
    await childOverlay.close();

    expect(focusSpy).toHaveBeenCalledTimes(1);
    expect(document.activeElement).toBe(childTrigger);

    childOverlay.cleanup();
});

test("adopting open state moves focus only when explicitly requested", () => {
    const { modal, backdrop, dialog, trigger } = elements();
    modal.setAttribute("role", "dialog");
    modal.tabIndex = -1;
    overlay = createOverlay(
        null,
        options({
            modal,
            backdrop,
            dialog,
            initialFocus: "dialog",
        }),
    );

    overlay.setOpen();

    expect(document.activeElement).toBe(trigger);

    overlay.closeNow();
    trigger.focus();
    overlay.setOpen({ focus: true });

    expect(document.activeElement).toBe(modal);
});

// --- Retained rendering and the top layer ---

test("a retained overlay stays in the top layer after closing and reopens without re-entering it", async () => {
    supportContentVisibility();
    const { modal, backdrop, dialog } = elements();
    const layer = fakeTopLayer(modal);
    overlay = createOverlay(null, options({ modal, backdrop, dialog }));

    await overlay.open();
    await overlay.close();
    await overlay.open();

    expect(layer.shows()).toBe(1);
    expect(layer.hides()).toBe(0);
    expect(modal.hidden).toBe(false);
});

test("without content-visibility the overlay leaves the top layer when it closes", async () => {
    const { modal, backdrop, dialog } = elements();
    const layer = fakeTopLayer(modal);
    overlay = createOverlay(null, options({ modal, backdrop, dialog }));

    await overlay.open();
    await overlay.close();

    expect(layer.hides()).toBe(1);
    expect(modal.hidden).toBe(true);
});

test("reopening beneath an open layer that entered later brings the overlay to the front", async () => {
    supportContentVisibility();
    const first = elements();
    const second = elements();
    const firstLayer = fakeTopLayer(first.modal);
    fakeTopLayer(second.modal);
    overlay = createOverlay(null, options(first));
    const other = createOverlay(null, options(second));

    await overlay.open();
    await overlay.close();
    await other.open();
    await overlay.open();

    expect(firstLayer.shows()).toBe(2);
    expect(firstLayer.hides()).toBe(1);

    other.cleanup();
});

test("reopening above closed layers that entered later keeps the top-layer membership", async () => {
    supportContentVisibility();
    const first = elements();
    const second = elements();
    const firstLayer = fakeTopLayer(first.modal);
    fakeTopLayer(second.modal);
    overlay = createOverlay(null, options(first));
    const other = createOverlay(null, options(second));

    await overlay.open();
    await overlay.close();
    await other.open();
    await other.close();
    await overlay.open();

    expect(firstLayer.shows()).toBe(1);
    expect(firstLayer.hides()).toBe(0);

    other.cleanup();
});

test("opens in the triggering task once its content has been styled", async () => {
    supportContentVisibility();
    const { modal, backdrop, dialog } = elements();
    fakeTopLayer(modal);
    overlay = createOverlay(null, options({ modal, backdrop, dialog }));
    await overlay.open();
    await overlay.close();

    const opening = overlay.open();

    expect(modal.dataset.state).toBe("open");
    expect(dialog.dataset.state).toBe("open");
    expect(await opening).toBe(true);
});

test("focus moving back into a closing overlay returns to the trigger", async () => {
    const motion = fakeAnimation();
    const { modal, backdrop, dialog, trigger } = elements();
    dialog.getAnimations = () => modal.dataset.state === "closed" ? [motion.animation] : [];
    overlay = createOverlay(null, options({ modal, backdrop, dialog }));
    await overlay.open();

    const closing = overlay.close();
    dialog.querySelector("button").focus();

    expect(document.activeElement).toBe(trigger);

    motion.finish();
    await closing;
});

test("a trigger inside a container that is leaving asks that container to place focus", async () => {
    const { modal, backdrop, dialog } = elements();
    const menu = document.createElement("div");
    const item = document.createElement("button");
    menu.appendChild(item);
    document.body.appendChild(menu);
    item.focus();
    overlay = createOverlay(null, options({ modal, backdrop, dialog }));
    await overlay.open();

    let requested = false;
    menu.addEventListener("hotwire:focus-return", () => { requested = true; });
    menu.setAttribute("aria-hidden", "true");
    await overlay.close();

    expect(requested).toBe(true);
});

test("clicks inside a closing overlay do not reach its controls", async () => {
    const motion = fakeAnimation();
    const { modal, backdrop, dialog } = elements();
    dialog.getAnimations = () => modal.dataset.state === "closed" ? [motion.animation] : [];
    const button = dialog.querySelector("button");
    const clicked = mock(() => {});
    button.addEventListener("click", clicked);
    overlay = createOverlay(null, options({ modal, backdrop, dialog }));
    await overlay.open();

    const closing = overlay.close();
    const event = new MouseEvent("click", { bubbles: true, cancelable: true });
    button.dispatchEvent(event);

    expect(clicked).not.toHaveBeenCalled();
    expect(event.defaultPrevented).toBe(true);

    motion.finish();
    await closing;
    await overlay.open();
    button.click();

    expect(clicked).toHaveBeenCalledTimes(1);
});

test("a retained overlay enters the top layer and prewarms its content once the page is idle", async () => {
    supportContentVisibility();
    const idle = [];
    globalThis.requestIdleCallback = (callback) => idle.push(callback);
    globalThis.cancelIdleCallback = () => {};
    const { modal, backdrop, dialog } = elements();
    const layer = fakeTopLayer(modal);
    let laidOut = 0;
    dialog.getBoundingClientRect = () => {
        laidOut++;

        return { x: 0, y: 0, width: 0, height: 0 };
    };
    overlay = createOverlay(null, options({ modal, backdrop, dialog }));
    await document.fonts?.ready;
    await tick();

    expect(layer.shows()).toBe(0);
    idle.forEach((callback) => callback());

    expect(layer.shows()).toBe(1);
    expect(laidOut).toBe(1);
    expect(modal.dataset.state).toBe("closed");

    await overlay.open();
    expect(layer.shows()).toBe(1);

    delete globalThis.requestIdleCallback;
    delete globalThis.cancelIdleCallback;
});

test("cleanup cancels a pending prewarm", async () => {
    supportContentVisibility();
    const idle = [];
    globalThis.requestIdleCallback = (callback) => idle.push(callback) && idle.length;
    globalThis.cancelIdleCallback = () => idle.splice(0);
    const { modal, backdrop, dialog } = elements();
    const layer = fakeTopLayer(modal);
    overlay = createOverlay(null, options({ modal, backdrop, dialog }));
    await tick();

    overlay.cleanup();
    overlay = null;
    idle.forEach((callback) => callback());

    expect(layer.shows()).toBe(0);

    delete globalThis.requestIdleCallback;
    delete globalThis.cancelIdleCallback;
});

function supportContentVisibility() {
    globalThis.CSS = { supports: (property, value) => property === "content-visibility" && value === "hidden" };
    const getComputedStyle = globalThis.getComputedStyle;
    globalThis.getComputedStyle = (element, pseudo) => {
        const style = getComputedStyle(element, pseudo);
        const skipped = element.dataset?.state === "closed" && !element.hasAttribute("data-presence");

        return new Proxy(style, {
            get: (target, property) => property === "contentVisibility" ? (skipped ? "hidden" : "visible") : Reflect.get(target, property),
        });
    };
}

function fakeTopLayer(element) {
    let shows = 0;
    let hides = 0;
    let open = false;
    element.showPopover = () => { shows++; open = true; };
    element.hidePopover = () => { hides++; open = false; };
    const matches = element.matches.bind(element);
    element.matches = (selector) => selector === ":popover-open" ? open : matches(selector);

    return { shows: () => shows, hides: () => hides };
}

function elements() {
    const trigger = document.createElement("button");
    const modal = document.createElement("div");
    const backdrop = document.createElement("div");
    const dialog = document.createElement("div");
    const close = document.createElement("button");

    modal.dataset.state = "closed";
    modal.dataset.motion = "default";
    modal.hidden = true;
    modal.setAttribute("inert", "");
    dialog.appendChild(close);
    modal.append(backdrop, dialog);
    document.body.append(trigger, modal);
    trigger.focus();

    return { backdrop, dialog, modal, trigger };
}

function options({ modal, backdrop, dialog, ...overrides }) {
    return {
        modalTarget: modal,
        backdropTarget: backdrop,
        dialogTarget: dialog,
        lockScrollClasses: ["overflow-hidden"],
        getTriggerElement: () => document.activeElement,
        ...overrides,
    };
}

function fakeAnimation() {
    const finished = deferred();

    return {
        animation: {
            effect: {
                getComputedTiming: () => ({ endTime: 100 }),
                target: null,
            },
            finished: finished.promise,
            playState: "running",
        },
        finish: () => finished.resolve(),
    };
}

function morphAttributeEvent(attributeName, mutationType = "update") {
    return new CustomEvent("turbo:before-morph-attribute", {
        bubbles: true,
        cancelable: true,
        detail: { attributeName, mutationType },
    });
}

function deferred() {
    let resolve;
    const promise = new Promise((settle) => {
        resolve = settle;
    });

    return { promise, resolve };
}

function tick() {
    return new Promise((resolve) => setTimeout(resolve, 0));
}
