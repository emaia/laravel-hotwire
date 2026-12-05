import { afterEach, beforeEach, expect, mock, test } from "bun:test";

import { mountController, mountMultipleControllers, wait } from "../../resources/js/helpers/test_stimulus.js";
import SidebarController from "../../resources/js/controllers/sidebar_controller.js";

const FRAME_WAIT = 20;

const floatingCleanup = mock(() => {});
const floatingState = {
    placement: "bottom-start",
    middlewareData: {},
};

const autoUpdate = mock((_anchor, _floating, update) => {
    update();

    return floatingCleanup;
});
const computePosition = mock(async () => ({
    x: 16,
    y: 24,
    placement: floatingState.placement,
    middlewareData: floatingState.middlewareData,
}));
const offset = mock((options) => ({ name: "offset", options }));
const flip = mock((options = {}) => ({ name: "flip", options }));
const shift = mock((options = {}) => ({ name: "shift", options }));
const size = mock((options) => ({ name: "size", options }));
const arrow = mock((options) => ({ name: "arrow", options }));
const hide = mock((options = {}) => ({ name: "hide", options }));

mock.module("@floating-ui/dom", () => ({
    autoUpdate,
    computePosition,
    offset,
    flip,
    shift,
    size,
    arrow,
    hide,
}));

const { default: TooltipController } = await import("../../resources/js/controllers/tooltip_controller.js");

let mounted;

beforeEach(() => {
    floatingCleanup.mockClear();
    autoUpdate.mockClear();
    computePosition.mockClear();
    offset.mockClear();
    flip.mockClear();
    shift.mockClear();
    size.mockClear();
    arrow.mockClear();
    hide.mockClear();
    floatingState.placement = "bottom-start";
    floatingState.middlewareData = {};
});

afterEach(async () => {
    await mounted?.cleanup();
    mounted = null;
    document.querySelectorAll('[data-slot="tooltip"]').forEach((tooltip) => tooltip.remove());
});

// --- open / positioning ---

test.serial("starts the auto-close timer only once placement lets a manual tooltip enter", async () => {
    let finishPosition;
    computePosition.mockImplementationOnce(() => new Promise((resolve) => { finishPosition = resolve; }));
    await mount(`
        <button data-controller="tooltip" data-tooltip-manual-value="true" data-tooltip-auto-close-after-value="2000"
            data-tooltip-motion-value="none">
            Copy ${tooltipTemplate("Copied")}
        </button>
    `);

    mounted.controller.show();
    await wait(0);
    expect(tooltip()?.dataset.state).toBe("closed");
    expect(mounted.controller.autoCloseTimer).toBeNull();

    finishPosition({ x: 16, y: 24, placement: "top", middlewareData: {} });
    await wait(0);
    expect(tooltip()?.dataset.state).toBe("open");
    expect(mounted.controller.autoCloseTimer).not.toBeNull();

    mounted.controller.disconnect();
    expect(mounted.controller.autoCloseTimer).toBeNull();
    expect(tooltip()).toBeNull();
});

test.serial("clones its Blade-authored source and leaves the template intact", async () => {
    await mount(`
        <button data-controller="tooltip">
            Hover me
            ${tooltipTemplate('Hello <strong>tooltip</strong>', 'class="source-class" data-theme="dark" dir="rtl"')}
        </button>
    `);

    const source = mounted.root.querySelector("template");
    const sourceSurface = source.content.querySelector("[data-tooltip-surface]");

    dispatchPointer(mounted.root, "pointerenter");
    await wait(FRAME_WAIT);

    expect(tooltip()).not.toBe(sourceSurface);
    expect(tooltip()?.innerHTML).toContain("Hello <strong>tooltip</strong>");
    expect(tooltip()?.classList.contains("source-class")).toBe(true);
    expect(tooltip()?.dataset.theme).toBe("dark");
    expect(tooltip()?.dir).toBe("rtl");
    expect(sourceSurface.dataset.state).toBe("closed");
    expect(sourceSurface.hidden).toBe(true);

    const firstClone = tooltip();

    mounted.controller.hide({ immediate: true });

    expect(tooltip()).toBeNull();
    expect(source.content.querySelector("[data-tooltip-surface]")).toBe(sourceSurface);

    dispatchPointer(mounted.root, "pointerenter");
    await wait(FRAME_WAIT);

    expect(tooltip()).not.toBe(firstClone);
    expect(tooltip()?.innerHTML).toContain("Hello <strong>tooltip</strong>");
});

test.serial("clones a standalone custom template without package slots or an arrow", async () => {
    await mount(`
        <button data-controller="tooltip">
            Help
            <template data-tooltip-target="template">
                <aside class="custom-help" data-theme="forest">Custom help</aside>
            </template>
        </button>
    `);

    dispatchPointer(mounted.root, "pointerenter");
    await wait(FRAME_WAIT);

    const customTooltip = document.body.querySelector(".custom-help");

    expect(customTooltip?.tagName).toBe("ASIDE");
    expect(customTooltip?.dataset.theme).toBe("forest");
    expect(customTooltip?.dataset.slot).toBeUndefined();
    expect(customTooltip?.getAttribute("role")).toBe("tooltip");
    expect(customTooltip?.querySelector("[data-tooltip-arrow]")).toBeNull();
});

test.serial("fails closed when the source template is missing", async () => {
    await mount(`<button data-controller="tooltip">Hover me</button>`);
    const handleError = mock(() => {});
    mounted.application.handleError = handleError;

    dispatchPointer(mounted.root, "pointerenter");
    await wait(0);

    expect(mounted.controller.isOpen).toBe(false);
    expect(tooltip()).toBeNull();
    expect(mounted.root.hasAttribute("aria-describedby")).toBe(false);
    expect(handleError).toHaveBeenCalledTimes(1);
    expect(handleError.mock.calls[0][1]).toBe("Error opening tooltip");
});

test.serial("fails closed when the source anatomy is invalid", async () => {
    await mount(`
        <button data-controller="tooltip">
            Hover me
            <template data-tooltip-target="template"><div>One</div><div>Two</div></template>
        </button>
    `);
    const handleError = mock(() => {});
    mounted.application.handleError = handleError;

    dispatchPointer(mounted.root, "pointerenter");
    await wait(0);

    expect(mounted.controller.isOpen).toBe(false);
    expect(tooltip()).toBeNull();
    expect(handleError).toHaveBeenCalledTimes(1);

    dispatchPointer(mounted.root, "pointerleave");
    dispatchPointer(mounted.root, "pointerenter");
    await wait(0);

    expect(handleError).toHaveBeenCalledTimes(1);
});

test.serial("fails closed when a custom source has more than one arrow", async () => {
    await mount(`
        <button data-controller="tooltip">
            Hover me
            <template data-tooltip-target="template">
                <div><span data-tooltip-arrow></span><span data-tooltip-arrow></span></div>
            </template>
        </button>
    `);
    const handleError = mock(() => {});
    mounted.application.handleError = handleError;

    dispatchPointer(mounted.root, "pointerenter");
    await wait(0);

    expect(mounted.controller.isOpen).toBe(false);
    expect(document.body.querySelector('[role="tooltip"]')).toBeNull();
    expect(handleError).toHaveBeenCalledTimes(1);
});

test.serial("removes partial anatomy when opening fails", async () => {
    await mount(tooltipTrigger());
    const handleError = mock(() => {});
    const partial = document.createElement("div");
    mounted.application.handleError = handleError;
    mounted.controller.createTooltip = () => {
        mounted.controller.tooltip = partial;
        document.body.append(partial);
        throw new Error("creation failed");
    };

    dispatchPointer(mounted.root, "pointerenter");
    await wait(0);

    expect(mounted.controller.isOpen).toBe(false);
    expect(partial.isConnected).toBe(false);
    expect(mounted.controller.tooltip).toBeNull();
    expect(handleError).toHaveBeenCalledTimes(1);
});

test.serial("opens a tooltip on pointerenter and positions it with Floating UI", async () => {
    await mount(tooltipTrigger(
        'data-tooltip-side-value="bottom" data-tooltip-align-value="end"',
        "Hello <strong>tooltip</strong>",
    ));

    dispatchPointer(mounted.root, "pointerenter");
    await wait(FRAME_WAIT);

    expect(tooltip()?.innerHTML).toContain("Hello <strong>tooltip</strong>");
    expect(tooltip()?.getAttribute("role")).toBe("tooltip");
    expect(tooltip()?.dataset.state).toBe("open");
    expect(tooltip()?.dataset.motion).toBe("default");
    expect(tooltip()?.style.left).toBe("16px");
    expect(tooltip()?.style.top).toBe("24px");
    expect(tooltip()?.dataset.side).toBe("bottom");
    expect(tooltip()?.dataset.align).toBe("start");
    expect(tooltipArrow()).toBeTruthy();
    expect(tooltipArrow()?.dataset.side).toBe("bottom");
    expect(mounted.root.getAttribute("aria-describedby")).toBe(tooltip()?.id);
    expect(autoUpdate).toHaveBeenCalledTimes(1);
    expect(computePosition.mock.calls[0][2].placement).toBe("bottom-end");
    expect(computePosition.mock.calls[0][2].strategy).toBe("fixed");
    expect(offset).toHaveBeenCalledWith({ mainAxis: 8, crossAxis: 0 });
    expect(size).not.toHaveBeenCalled();
    expect(arrow).toHaveBeenCalledWith({ element: tooltipArrow(), padding: 4 });
    expect(hide).toHaveBeenCalled();
});

test.serial("opens a tooltip on focusin", async () => {
    await mount(tooltipTrigger("", "Focused", "Focus me"));

    mounted.root.dispatchEvent(new Event("focusin", { bubbles: true }));
    await wait(FRAME_WAIT);

    expect(tooltip()?.textContent).toContain("Focused");
});

test.serial("removes a tooltip and its ARIA reference when first placement fails", async () => {
    computePosition.mockRejectedValueOnce(new Error("positioning failed"));
    await mount(tooltipTrigger());
    const handleError = mock(() => {});
    mounted.application.handleError = handleError;

    dispatchPointer(mounted.root, "pointerenter");
    await wait(FRAME_WAIT);

    expect(mounted.controller.isOpen).toBe(false);
    expect(tooltip()).toBeNull();
    expect(mounted.root.hasAttribute("aria-describedby")).toBe(false);
    expect(floatingCleanup).toHaveBeenCalledTimes(1);
    expect(handleError).toHaveBeenCalledTimes(1);
});

test.serial("ignores touch pointer hover", async () => {
    await mount(tooltipTrigger());

    dispatchPointer(mounted.root, "pointerenter", "touch");
    await wait(0);

    expect(tooltip()).toBeNull();
    expect(autoUpdate).not.toHaveBeenCalled();
});

// --- close behavior ---

test.serial("closes after pointerleave and close delay", async () => {
    await openWithPointer(tooltipTrigger('data-tooltip-close-delay-value="1"'));

    dispatchPointer(mounted.root, "pointerleave");
    await wait(5);

    expect(tooltip()).toBeNull();
    expect(floatingCleanup).toHaveBeenCalledTimes(1);
});

test.serial("reentering during exit keeps the tooltip and cancels stale teardown", async () => {
    await openWithPointer(tooltipTrigger('data-tooltip-close-delay-value="0"'));
    const element = tooltip();
    const exitMotion = fakeAnimation();
    element.getAnimations = () => element.dataset.state === "closed" ? [exitMotion.animation] : [];

    dispatchPointer(mounted.root, "pointerleave");

    expect(tooltip()).toBe(element);
    expect(element.dataset.state).toBe("closed");
    expect(element.hidden).toBe(false);

    dispatchPointer(element, "pointerenter");
    await wait(FRAME_WAIT);
    exitMotion.finish();
    await wait(0);

    expect(tooltip()).toBe(element);
    expect(element.dataset.state).toBe("open");
    expect(element.hidden).toBe(false);
    expect(floatingCleanup).not.toHaveBeenCalled();
});

test.serial("motion none removes the tooltip immediately", async () => {
    await openWithPointer(tooltipTrigger('data-tooltip-motion-value="none"'));
    const element = tooltip();
    element.getAnimations = () => [fakeAnimation().animation];

    mounted.controller.hide();

    expect(tooltip()).toBeNull();
});

test.serial("immediate removal clears tooltip hover state before reopening", async () => {
    await openWithPointer(tooltipTrigger('data-tooltip-motion-value="none"'));
    dispatchPointer(tooltip(), "pointerenter");

    mounted.controller.hide({ immediate: true });
    dispatchPointer(mounted.root, "pointerenter");
    await wait(FRAME_WAIT);
    dispatchPointer(mounted.root, "pointerleave");
    await wait(120);

    expect(tooltip()).toBeNull();
});

test.serial("stays open while the tooltip itself is hovered", async () => {
    await openWithPointer(tooltipTrigger('data-tooltip-close-delay-value="1"'));
    const element = tooltip();

    dispatchPointer(mounted.root, "pointerleave");
    dispatchPointer(element, "pointerenter");
    await wait(5);

    expect(tooltip()).toBe(element);

    dispatchPointer(element, "pointerleave");
    await wait(5);

    expect(tooltip()).toBeNull();
});

test.serial("closes on focusout when the tooltip is not hovered", async () => {
    await mount(tooltipTrigger('data-tooltip-close-delay-value="1"', "Tooltip", "Focus me"));

    mounted.root.dispatchEvent(new Event("focusin", { bubbles: true }));
    await wait(FRAME_WAIT);
    mounted.root.dispatchEvent(new Event("focusout", { bubbles: true }));
    await wait(5);

    expect(tooltip()).toBeNull();
});

test.serial("closes on Escape without moving focus", async () => {
    await openWithPointer(tooltipTrigger());
    mounted.root.focus();

    expect(mounted.root.hasAttribute("data-hotwire-escape-scope")).toBe(true);

    const event = new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true });
    document.dispatchEvent(event);

    expect(event.defaultPrevented).toBe(true);
    expect(document.activeElement).toBe(mounted.root);
    expect(tooltip()).toBeNull();
    expect(mounted.root.hasAttribute("data-hotwire-escape-scope")).toBe(false);
});

test.serial("composing Escape leaves the tooltip open", async () => {
    await openWithPointer(tooltipTrigger("", "Help", "Input"));
    mounted.root.focus();

    const event = new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true });
    Object.defineProperty(event, "isComposing", { value: true });
    mounted.root.dispatchEvent(event);

    expect(event.defaultPrevented).toBe(false);
    expect(document.activeElement).toBe(mounted.root);
    expect(tooltip()).not.toBeNull();
});

test.serial("legacy composing Escape leaves the tooltip open", async () => {
    await openWithPointer(tooltipTrigger("", "Help", "Input"));
    mounted.root.focus();

    const event = new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true });
    Object.defineProperty(event, "keyCode", { value: 229 });
    mounted.root.dispatchEvent(event);

    expect(event.defaultPrevented).toBe(false);
    expect(document.activeElement).toBe(mounted.root);
    expect(tooltip()).not.toBeNull();
});

test.serial("closes when the trigger is activated", async () => {
    await openWithPointer(tooltipTrigger());

    mounted.root.click();

    expect(tooltip()).toBeNull();
});

test.serial("cleans up on disconnect", async () => {
    await openWithPointer(tooltipTrigger());

    mounted.controller.disconnect();

    expect(tooltip()).toBeNull();
    expect(mounted.root.hasAttribute("aria-describedby")).toBe(false);
    expect(floatingCleanup).toHaveBeenCalledTimes(1);
});

test.serial("preserves an escape scope owned by another controller", async () => {
    await openWithPointer(tooltipTrigger('data-hotwire-escape-scope'));

    mounted.controller.hide({ immediate: true });

    expect(mounted.root.hasAttribute("data-hotwire-escape-scope")).toBe(true);
});

test.serial("cleans up before Turbo caches the page", async () => {
    await openWithPointer(tooltipTrigger());

    document.dispatchEvent(new CustomEvent("turbo:before-cache", { bubbles: true }));

    expect(tooltip()).toBeNull();
    expect(mounted.root.hasAttribute("aria-describedby")).toBe(false);
});

// --- aria ---

test.serial("preserves existing aria-describedby tokens", async () => {
    await openWithPointer(tooltipTrigger('aria-describedby="existing help"'));
    const id = tooltip().id;

    expect(mounted.root.getAttribute("aria-describedby")).toBe(`existing help ${id}`);

    mounted.controller.hide();

    expect(mounted.root.getAttribute("aria-describedby")).toBe("existing help");
});

test.serial("passes positioning values through to Floating UI", async () => {
    await openWithPointer(tooltipTrigger(`
        data-tooltip-side-value="right"
        data-tooltip-align-value="end"
        data-tooltip-side-offset-value="12"
        data-tooltip-align-offset-value="-4"
        data-tooltip-strategy-value="absolute"
        data-tooltip-flip-value="false"
        data-tooltip-shift-value="false"
    `));

    expect(computePosition.mock.calls[0][2].placement).toBe("right-end");
    expect(computePosition.mock.calls[0][2].strategy).toBe("absolute");
    expect(offset).toHaveBeenCalledWith({ mainAxis: 12, crossAxis: -4 });
    expect(flip).not.toHaveBeenCalled();
    expect(shift).not.toHaveBeenCalled();
});

// --- conditional enablement ---

test.serial("observes conditional enablement only while open", async () => {
    await mount(`
        <div data-slot="sidebar" data-collapsible="icon">
            <button
                data-controller="tooltip"
                data-tooltip-enabled-when-value="[data-slot=sidebar][data-collapsible=icon]"
            >Map ${tooltipTemplate("Map")}</button>
        </div>
    `);

    expect(mounted.controller.observer).toBeNull();

    dispatchPointer(mounted.root, "pointerenter");
    await wait(FRAME_WAIT);

    expect(mounted.controller.observer).not.toBeNull();

    mounted.controller.hide({ immediate: true });

    expect(mounted.controller.observer).toBeNull();
});

test.serial("does not open when enabledWhen does not match", async () => {
    await mount(`
        <div data-slot="sidebar" data-collapsible="">
            <button
                data-controller="tooltip"
                data-tooltip-enabled-when-value="[data-slot=sidebar][data-collapsible=icon]"
            >Map ${tooltipTemplate("Map")}</button>
        </div>
    `);

    dispatchPointer(mounted.root, "pointerenter");
    await wait(0);

    expect(tooltip()).toBeNull();
});

test.serial("opens when enabledWhen matches an ancestor", async () => {
    await openWithPointer(`
        <div data-slot="sidebar" data-collapsible="icon">
            <button
                data-controller="tooltip"
                data-tooltip-enabled-when-value="[data-slot=sidebar][data-collapsible=icon]"
            >Map ${tooltipTemplate("Map")}</button>
        </div>
    `);

    expect(tooltip()).toBeTruthy();
});

test.serial("hides the tooltip when enabledWhen stops matching", async () => {
    await openWithPointer(`
        <div data-slot="sidebar" data-collapsible="icon">
            <button
                data-controller="tooltip"
                data-tooltip-enabled-when-value="[data-slot=sidebar][data-collapsible=icon]"
            >Map ${tooltipTemplate("Map")}</button>
        </div>
    `);

    mounted.root.closest('[data-slot="sidebar"]').dataset.collapsible = "";
    mounted.controller.syncEnabledState();

    expect(tooltip()).toBeNull();
});

test.serial("invalid enabledWhen selectors fail closed", async () => {
    await mount(tooltipTrigger('data-tooltip-enabled-when-value="["'));

    dispatchPointer(mounted.root, "pointerenter");
    await wait(0);

    expect(tooltip()).toBeNull();
});

test.serial("enables sidebar icon rail tooltips after the sidebar collapses", async () => {
    mounted = await mountMultipleControllers({ sidebar: SidebarController, tooltip: TooltipController }, `
        <div data-controller="sidebar" data-sidebar-open-value="true" data-state="expanded">
            <button data-slot="sidebar-trigger" data-action="click->sidebar#toggle">Toggle</button>
            <div
                data-slot="sidebar"
                data-sidebar-collapsible="icon"
                data-state="expanded"
                data-collapsible=""
            >
                <a
                    href="/components/map"
                    data-slot="sidebar-menu-button"
                    data-controller="tooltip"
                    data-tooltip-side-value="right"
                    data-tooltip-enabled-when-value="[data-slot=sidebar][data-collapsible=icon]"
                >
                    <svg></svg>
                    <span>Map</span>
                    ${tooltipTemplate("Map")}
                </a>
            </div>
        </div>
    `);
    await wait(0);

    const tooltipElement = document.querySelector("[data-controller~='tooltip']");
    dispatchPointer(tooltipElement, "pointerenter");
    await wait(0);

    expect(tooltip()).toBeNull();

    document.querySelector("[data-slot='sidebar-trigger']").click();
    await wait(0);

    dispatchPointer(tooltipElement, "pointerenter");
    await wait(FRAME_WAIT);

    expect(document.querySelector("[data-slot='sidebar']").dataset.collapsible).toBe("icon");
    expect(tooltip()?.textContent).toContain("Map");
});

// --- confirmation ---

test.serial("confirm swaps an open tooltip to the confirmation and back while it is hovered", async () => {
    await openWithPointer(confirmingTrigger('data-tooltip-confirm-duration-value="30"'));
    const element = tooltip();
    expect(element.textContent).toContain("Copy");

    mounted.controller.confirm();

    expect(tooltip()).toBe(element);
    expect(element.textContent).toContain("Copied");
    expect(element.textContent).not.toContain("Copy number");
    expect(element.querySelectorAll('[data-slot="tooltip-arrow"]')).toHaveLength(1);
    expect(mounted.root.getAttribute("aria-describedby")).toBe(element.id);

    await wait(45);
    expect(tooltip()).toBe(element);
    expect(element.textContent).toContain("Copy number");
    expect(element.dataset.state).toBe("open");
});

test.serial("confirm opens a closed tooltip with the confirmation and closes it when nothing holds it open", async () => {
    await mount(confirmingTrigger('data-tooltip-confirm-duration-value="60" data-tooltip-motion-value="none"'));

    mounted.controller.confirm();
    await wait(FRAME_WAIT);
    expect(tooltip()?.textContent).toContain("Copied");
    expect(tooltip()?.dataset.state).toBe("open");

    await wait(60);
    expect(tooltip()).toBeNull();
});

test.serial("activating a trigger with a confirmation keeps its tooltip open", async () => {
    await openWithPointer(confirmingTrigger());

    click(mounted.root, 1);
    await wait(5);

    expect(tooltip()?.dataset.state).toBe("open");
});

test.serial("leaving with the pointer during the confirmation closes the tooltip even after a mouse click focused it", async () => {
    await openWithPointer(confirmingTrigger('data-tooltip-close-delay-value="1" data-tooltip-motion-value="none"'));
    mounted.root.dispatchEvent(new Event("focusin"));
    click(mounted.root, 1);
    mounted.controller.confirm();

    dispatchPointer(mounted.root, "pointerleave");
    await wait(5);

    expect(tooltip()).toBeNull();
});

test.serial("keyboard activation returns to the label after the confirmation while the trigger keeps focus", async () => {
    await mount(confirmingTrigger('data-tooltip-confirm-duration-value="20"'));
    mounted.root.focus();
    await wait(FRAME_WAIT);
    click(mounted.root, 0);
    mounted.controller.confirm();
    expect(tooltip()?.textContent).toContain("Copied");

    await wait(35);
    expect(tooltip()?.textContent).toContain("Copy number");
    expect(tooltip()?.dataset.state).toBe("open");
});

test.serial("a second confirm renews the confirmation", async () => {
    await openWithPointer(confirmingTrigger('data-tooltip-confirm-duration-value="40"'));

    mounted.controller.confirm();
    await wait(25);
    mounted.controller.confirm();
    await wait(25);
    expect(tooltip()?.textContent).toContain("Copied");

    await wait(30);
    expect(tooltip()?.textContent).toContain("Copy number");
});

test.serial("Escape during the confirmation closes it and the next hover shows the label", async () => {
    await openWithPointer(confirmingTrigger('data-tooltip-motion-value="none"'));
    mounted.controller.confirm();

    window.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true }));
    expect(tooltip()).toBeNull();
    expect(mounted.controller.confirmTimer).toBeNull();

    dispatchPointer(mounted.root, "pointerenter");
    await wait(FRAME_WAIT);
    expect(tooltip()?.textContent).toContain("Copy number");
});

test.serial("reopening a tooltip that is leaving during the confirmation shows the label", async () => {
    await openWithPointer(confirmingTrigger('data-tooltip-close-delay-value="0"'));
    const element = tooltip();
    const exitMotion = fakeAnimation();
    element.getAnimations = () => element.dataset.state === "closed" ? [exitMotion.animation] : [];
    mounted.controller.confirm();

    dispatchPointer(mounted.root, "pointerleave");
    expect(tooltip()).toBe(element);
    dispatchPointer(mounted.root, "pointerenter");
    await wait(FRAME_WAIT);
    exitMotion.finish();
    await wait(0);

    expect(tooltip()).toBe(element);
    expect(element.textContent).toContain("Copy number");
});

test.serial("confirm keeps a nested arrow and its text when it swaps and restores the label", async () => {
    await openWithPointer(`
        <button data-controller="tooltip" data-tooltip-confirm-duration-value="30">
            Copy
            <template data-tooltip-target="template">
                <div data-slot="tooltip"><div class="body">Copy number<span data-tooltip-arrow data-slot="tooltip-arrow"></span></div></div>
            </template>
            <template data-tooltip-target="confirmation">
                <div data-slot="tooltip"><div class="body">Copied<span data-tooltip-arrow data-slot="tooltip-arrow"></span></div></div>
            </template>
        </button>
    `);
    const arrow = tooltipArrow();

    mounted.controller.confirm();
    expect(tooltip().textContent).toContain("Copied");
    expect(tooltipArrow()).toBe(arrow);
    expect(tooltip().contains(arrow)).toBe(true);

    await wait(45);
    expect(tooltip().textContent).toContain("Copy number");
    expect(tooltipArrow()).toBe(arrow);
});

test.serial("the confirmation duration starts once the tooltip has entered", async () => {
    let finishPosition;
    computePosition.mockImplementationOnce(() => new Promise((resolve) => { finishPosition = resolve; }));
    await mount(confirmingTrigger('data-tooltip-confirm-duration-value="20" data-tooltip-motion-value="none"'));

    mounted.controller.confirm();
    await wait(40);
    expect(tooltip()?.textContent).toContain("Copied");
    expect(mounted.controller.confirmTimer).toBeNull();

    finishPosition({ x: 16, y: 24, placement: "top", middlewareData: {} });
    await wait(0);
    expect(tooltip()?.dataset.state).toBe("open");
    expect(mounted.controller.confirmTimer).not.toBeNull();

    await wait(30);
    expect(tooltip()).toBeNull();
});

test.serial("a confirmation after the pointer has left does not inherit the label's pending close", async () => {
    await openWithPointer(confirmingTrigger('data-tooltip-close-delay-value="30" data-tooltip-confirm-duration-value="120"'));

    dispatchPointer(mounted.root, "pointerleave");
    mounted.controller.confirm();
    await wait(60);
    expect(tooltip()?.textContent).toContain("Copied");
    expect(tooltip()?.dataset.state).toBe("open");

    await wait(100);
    expect(tooltip()?.dataset.state).not.toBe("open");
});

test.serial("keyboard activation after a mouse click restores focus so the label returns", async () => {
    await mount(confirmingTrigger('data-tooltip-confirm-duration-value="20" data-tooltip-close-delay-value="1" data-tooltip-motion-value="none"'));
    mounted.root.focus();
    dispatchPointer(mounted.root, "pointerenter");
    await wait(FRAME_WAIT);
    click(mounted.root, 1);
    dispatchPointer(mounted.root, "pointerleave");
    await wait(10);
    expect(tooltip()).toBeNull();

    click(mounted.root, 0);
    mounted.controller.confirm();
    await wait(FRAME_WAIT);
    expect(tooltip()?.textContent).toContain("Copied");

    await wait(30);
    expect(tooltip()?.textContent).toContain("Copy number");
    expect(tooltip()?.dataset.state).toBe("open");
});

async function mount(html) {
    mounted = await mountController("tooltip", TooltipController, html);
}

async function openWithPointer(html) {
    await mount(html);
    dispatchPointer(mounted.root, "pointerenter");
    await wait(FRAME_WAIT);
}

function tooltip() {
    return document.querySelector('[data-slot="tooltip"]');
}

function tooltipArrow() {
    return tooltip()?.querySelector('[data-slot="tooltip-arrow"]');
}

function tooltipTemplate(content = "Tooltip", attributes = "") {
    return `
        <template data-tooltip-target="template">
            <div
                data-tooltip-surface
                data-slot="tooltip"
                data-state="closed"
                data-motion="default"
                role="tooltip"
                hidden
                inert
                ${attributes}
            >
                ${content}
                <div data-tooltip-arrow data-slot="tooltip-arrow"></div>
            </div>
        </template>
    `;
}

function tooltipTrigger(attributes = "", content = "Tooltip", label = "Hover me") {
    return `
        <button data-controller="tooltip" ${attributes}>
            ${label}
            ${tooltipTemplate(content)}
        </button>
    `;
}

function confirmingTrigger(attributes = "") {
    return `
        <button data-controller="tooltip" ${attributes}>
            Copy
            ${tooltipTemplate("Copy number")}
            <template data-tooltip-target="confirmation">
                <div data-slot="tooltip">Copied<div data-tooltip-arrow data-slot="tooltip-arrow"></div></div>
            </template>
        </button>
    `;
}

function click(element, detail) {
    element.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true, detail }));
}

function dispatchPointer(element, type, pointerType = "mouse") {
    const event = new Event(type, { bubbles: false, cancelable: true });
    Object.defineProperty(event, "pointerType", { value: pointerType });
    element.dispatchEvent(event);
}

function fakeAnimation() {
    let resolve;
    const finished = new Promise((settle) => {
        resolve = settle;
    });

    return {
        animation: {
            effect: { getComputedTiming: () => ({ endTime: 150 }) },
            finished,
            playState: "running",
        },
        finish: resolve,
    };
}
