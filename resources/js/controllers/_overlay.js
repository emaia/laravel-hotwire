// @hotwire-package
// Shared overlay lifecycle for modal, sheet, drawer and sidebar controllers.

import { FocusTrap } from "./_focus_trap.js";
import { isComposing } from "./_composition.js";
import { activateTopOverlay, registerOverlay, unregisterOverlay, isTopOverlay, overlayPosition } from "./_overlay_stack.js";
import { createPresence } from "./_presence.js";
import { createTopLayer } from "./_top_layer.js";
import { rememberSnapshotState, forgetSnapshotState } from "./_snapshot.js";

const ESCAPE_SCOPE_SELECTOR = "[data-hotwire-escape-scope]";
const handledEscapeEvents = new WeakSet();

const bodyScrollLock = {
    body: null,
    count: 0,
    classes: new Map(),
    paddingInlineEnd: null,
    paddingInlineEndPriority: null,
    trailingPaddingProperties: [],
};

const BLOCKED_WHILE_CLOSING = ["click", "pointerdown", "mousedown", "touchstart", "submit", "input", "change"];

function isOpenSurface(element) {
    return element.matches('[data-state="open"], [data-mobile-state="open"]');
}

export function createOverlay(
    _controller,
    {
        modalTarget,
        backdropTarget,
        dialogTarget,
        lockScrollClasses = [],
        lockScroll = true,
        closeOnEscape = true,
        escapeCapture = false,
        stopEscapePropagation = false,
        topLayer = true,
        onEscape,
        onOpen,
        onClose,
        getTriggerElement,
        initialFocus = "first-focusable",
        initialFocusFallback = null,
        stateAttribute = "state",
        retain = true,
        stateMirrors = [],
        closeWhen = null,
        requestClose = null,
    },
) {
    const presence = createPresence(modalTarget, {
        motionElements: [backdropTarget, dialogTarget],
        stateMirrors,
        stateAttribute,
        retain,
    });
    const focusTrap = new FocusTrap(modalTarget, {
        initialFocus,
        fallback: initialFocusFallback,
    });
    const topLayerHandle = createTopLayer(modalTarget, { enabled: topLayer, suppressAutofocus: true });
    let desiredOpen = false;
    let destroyed = false;
    let triggerElement = null;
    let stackEntry = null;
    let unregisterStackEntry = null;
    let focusTrapReady = false;
    let initialFocusPending = false;
    let scrollLocked = false;
    let opening = null;
    let closing = null;
    let prewarmHandle = null;
    const stateDataAttribute = `data-${stateAttribute.replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`)}`;
    const managedPresenceAttributes = new Set(["data-presence", "hidden", "inert", "aria-hidden", stateDataAttribute]);
    // Presence mirrors the root's state and motion onto the moving parts, which the server renders without them.
    const managedPartAttributes = new Set(["data-presence", "data-motion", stateDataAttribute]);
    const mirrorTargets = stateMirrors.filter((mirror) => mirror && mirror !== modalTarget);
    const morphTargets = [...new Set([modalTarget, backdropTarget, dialogTarget, ...mirrorTargets].filter(Boolean))];
    const managedTopLayerAttributes = new Set([
        "popover",
        "data-hotwire-top-layer",
        "data-hotwire-top-layer-popover",
    ]);

    function preserveManagedAttributesDuringMorph(event) {
        const attributeName = event.detail?.attributeName;
        if (event.target !== modalTarget) {
            const managed = mirrorTargets.includes(event.target)
                ? attributeName === stateDataAttribute
                : morphTargets.includes(event.target) && managedPartAttributes.has(attributeName);
            if (managed) event.preventDefault();

            return;
        }

        const managedPresence = managedPresenceAttributes.has(attributeName);
        const activeTopLayer = topLayerHandle.isShown && managedTopLayerAttributes.has(attributeName);
        if (!managedPresence && !activeTopLayer) return;

        event.preventDefault();
    }

    function handleEscapeKey(event) {
        if (isComposing(event)) return;
        if (!closeOnEscape || event.key !== "Escape" || !desiredOpen) return;
        if (handledEscapeEvents.has(event)) return;
        if (!isTop()) return;
        if (isNestedEscapeScopeEvent(event, dialogTarget)) return;
        if (hasPendingSearchClear(event, dialogTarget)) return;

        handledEscapeEvents.add(event);

        if (stopEscapePropagation) {
            event.stopImmediatePropagation();
            event.preventDefault();
        }

        if (typeof onEscape === "function") {
            onEscape(event);
        } else {
            close();
        }
    }

    // Above the breakpoint the overlay closes and refuses to open, so an open sheet hidden by CSS cannot lock the page.
    const closeMedia = closeWhen && typeof window.matchMedia === "function" ? window.matchMedia(closeWhen) : null;
    const closeForMedia = () => {
        if (closeMedia.matches && (desiredOpen || presence.phase === "opening")) {
            void close({ restoreFocus: false, source: "media" });
        }
    };
    closeMedia?.addEventListener("change", closeForMedia);

    // Another overlay opening exclusively closes this one, unless one of them contains the other.
    const closeForExclusiveOpen = (event) => {
        const target = event.detail?.element;
        if (!target || (!desiredOpen && presence.phase !== "opening")) return;
        if (modalTarget.contains(target) || target.contains(modalTarget)) return;

        if (requestClose) requestClose();
        else void close({ source: "command" });
    };
    document.addEventListener("hotwire:overlay-exclusive-open", closeForExclusiveOpen);

    document.addEventListener("keydown", handleEscapeKey, escapeCapture);
    for (const target of morphTargets) {
        target.addEventListener("turbo:before-morph-attribute", preserveManagedAttributesDuringMorph);
    }
    modalTarget.addEventListener("focusin", returnFocusWhileClosing);
    schedulePrewarm();
    for (const type of BLOCKED_WHILE_CLOSING) modalTarget.addEventListener(type, blockInputWhileClosing, true);

    async function open() {
        if (destroyed || closeMedia?.matches) return false;
        if (desiredOpen && presence.phase !== "closing") return opening ?? true;

        desiredOpen = true;
        initialFocusPending = true;
        triggerElement = typeof getTriggerElement === "function" ? getTriggerElement() : document.activeElement;

        // The top layer comes first: entering it after the content is styled would restyle the content again.
        enterTopLayer();
        registerStack();
        lockScrollIfNeeded();
        const operation = presence.open({
            onEnter: () => {
                focusTrapReady = true;
                activateTopOverlay(stackEntry);
            },
        });
        opening = operation;
        let completed;
        try {
            completed = await operation;
        } catch (error) {
            if (opening === operation) {
                opening = null;
                resetFailedOpen();
            }

            throw error;
        }
        if (opening !== operation) return false;

        opening = null;

        if (!completed || !desiredOpen || destroyed) {
            if (!destroyed) resetFailedOpen();

            return false;
        }

        onOpen?.();

        return true;
    }

    async function close({ restoreFocus = true, source = "programmatic" } = {}) {
        if (destroyed) return false;
        if (!desiredOpen && presence.phase === "closing") return closing;
        if (!desiredOpen && presence.phase === "closed") return true;

        opening = null;
        desiredOpen = false;
        focusTrapReady = false;
        initialFocusPending = false;
        const operation = presence.close();
        closing = operation;
        unregisterStack();
        unlockScrollIfNeeded();
        if (restoreFocus) restoreTriggerFocus();

        const completed = await operation;
        if (closing === operation) closing = null;

        if (!completed || desiredOpen || destroyed) return false;

        // Retained content stays in the top layer, so reopening skips the costly re-entry.
        if (!presence.retains) topLayerHandle.hide();
        onClose?.(source);

        return true;
    }

    function cleanup() {
        if (destroyed) return;

        destroyed = true;
        opening = null;
        cancelPrewarm();
        closeMedia?.removeEventListener("change", closeForMedia);
        document.removeEventListener("hotwire:overlay-exclusive-open", closeForExclusiveOpen);
        document.removeEventListener("keydown", handleEscapeKey, escapeCapture);
        for (const target of morphTargets) {
            target.removeEventListener("turbo:before-morph-attribute", preserveManagedAttributesDuringMorph);
        }
        modalTarget.removeEventListener("focusin", returnFocusWhileClosing);
        for (const type of BLOCKED_WHILE_CLOSING) modalTarget.removeEventListener(type, blockInputWhileClosing, true);
        desiredOpen = false;
        focusTrapReady = false;
        initialFocusPending = false;
        presence.cleanup();
        unregisterStack();
        unlockScrollIfNeeded();
        focusTrap.deactivate();
        topLayerHandle.cleanup();
        triggerElement = null;
    }

    function closeNow({ restoreFocus = false } = {}) {
        if (destroyed) return false;

        const wasOpen = desiredOpen || presence.phase !== "closed";
        opening = null;
        desiredOpen = false;
        focusTrapReady = false;
        initialFocusPending = false;
        presence.sync(false);
        unregisterStack();
        unlockScrollIfNeeded();
        topLayerHandle.hide();
        if (restoreFocus) restoreTriggerFocus();
        if (wasOpen) onClose?.("cleanup");

        return true;
    }

    function setOpen({ notify = true, focus = false, stackPosition = null, topLayerPosition = null } = {}) {
        if (destroyed || desiredOpen) return false;
        // Markup restored as open past the breakpoint settles closed instead.
        if (closeMedia?.matches) {
            presence.sync(false);
            return false;
        }

        desiredOpen = true;
        initialFocusPending = focus;
        triggerElement = typeof getTriggerElement === "function" ? getTriggerElement() : document.activeElement;
        presence.sync(true);
        focusTrapReady = true;
        topLayerHandle.show(topLayerPosition);
        lockScrollIfNeeded();
        registerStack(stackPosition);
        if (notify) onOpen?.();

        return true;
    }

    // The first opening would otherwise pay for entering the top layer and for the first style and layout of its
    // content; doing both while the page is idle makes it as cheap as any reopening.
    function schedulePrewarm() {
        if (!presence.retains) return;

        const fontsReady = document.fonts?.ready ?? Promise.resolve();
        void fontsReady.then(() => {
            if (destroyed) return;

            const requestIdle = globalThis.requestIdleCallback ?? ((callback) => setTimeout(callback, 1));
            prewarmHandle = requestIdle(prewarm, { timeout: 3000 });
        });
    }

    function prewarm() {
        prewarmHandle = null;
        if (destroyed || desiredOpen || presence.phase !== "closed") return;

        enterTopLayer();
        presence.prewarm();
    }

    function cancelPrewarm() {
        if (prewarmHandle === null) return;

        (globalThis.cancelIdleCallback ?? clearTimeout)(prewarmHandle);
        prewarmHandle = null;
    }

    function enterTopLayer() {
        if (!topLayerHandle.isShown) {
            topLayerHandle.show();
        } else if (topLayerHandle.hasLayerAbove(isOpenSurface)) {
            topLayerHandle.bringToFront();
        }
    }

    // Stands in for `inert` while the surface leaves: toggling inert would restyle the whole content.
    function blockInputWhileClosing(event) {
        if (presence.phase !== "closing" || desiredOpen) return;

        event.preventDefault();
        event.stopPropagation();
    }

    function returnFocusWhileClosing(event) {
        if (presence.phase !== "closing" || desiredOpen) return;
        if (!modalTarget.contains(event.target)) return;

        restoreTriggerFocus();
    }

    function registerStack(position = null) {
        if (unregisterStackEntry) return;

        stackEntry ??= {
            activateFocusTrap: () => {
                if (!focusTrapReady) return false;

                const moveFocus = initialFocusPending;
                initialFocusPending = false;
                focusTrap.activate({ moveFocus });

                return true;
            },
            deactivateFocusTrap: () => focusTrap.deactivate(),
        };

        unregisterStackEntry = registerOverlay(stackEntry, position);
    }

    function unregisterStack() {
        if (unregisterStackEntry) {
            unregisterStackEntry();
            unregisterStackEntry = null;

            return;
        }

        if (stackEntry) unregisterOverlay(stackEntry);
    }

    function isTop() {
        return stackEntry !== null && isTopOverlay(stackEntry);
    }

    function resetFailedOpen() {
        desiredOpen = false;
        focusTrapReady = false;
        initialFocusPending = false;
        unregisterStack();
        unlockScrollIfNeeded();
        topLayerHandle.hide();
    }

    function lockScrollIfNeeded() {
        if (!lockScroll || scrollLocked) return;

        lockBodyScroll(lockScrollClasses);
        scrollLocked = true;
    }

    function unlockScrollIfNeeded() {
        if (!scrollLocked) return;

        unlockBodyScroll(lockScrollClasses);
        scrollLocked = false;
    }

    function restoreTriggerFocus() {
        const trigger = triggerElement;
        if (!trigger || trigger.disabled || typeof trigger.focus !== "function") return;

        try {
            trigger.focus({ preventScroll: true });
        } catch (_error) {
            trigger.focus();
        }

        // A trigger that can no longer take focus, such as an item of a menu that has closed or is still exiting,
        // asks its container to place focus instead of leaving it on the body. An exiting surface is hidden from
        // assistive technology but stays focusable until its motion ends, so it counts as unable to keep focus.
        if (trigger.isConnected && (document.activeElement !== trigger || trigger.closest('[aria-hidden="true"]'))) {
            trigger.dispatchEvent(new CustomEvent("hotwire:focus-return", { bubbles: true }));
        }
    }

    function setTriggerElement(element) {
        triggerElement = element;
    }

    function restoreAfterReconnect() {
        if (destroyed || !desiredOpen) return;

        topLayerHandle.restore();
    }

    return {
        get isOpen() { return desiredOpen; },
        get isOpening() { return presence.phase === "opening"; },
        get isClosing() { return presence.phase === "closing"; },
        get phase() { return presence.phase; },
        get settled() { return opening ?? closing ?? Promise.resolve(true); },
        get stackPosition() { return stackEntry ? overlayPosition(stackEntry) : -1; },
        get topLayerPosition() { return topLayerHandle.position; },
        get isTop() { return isTop(); },
        setOpen,
        open,
        close,
        closeNow,
        setTriggerElement,
        restoreAfterReconnect,
        cleanup,
    };
}

// Capture-phase dismissal must leave an enhanced search's own Escape handler a chance to clear.
function hasPendingSearchClear(event, dialogTarget) {
    const input = event.target;
    if (!input?.matches?.('input[type="search"][data-hotwire-escape-clear]')) return false;

    return Boolean(dialogTarget?.contains(input) && input.value !== "" && !input.matches(":disabled") && !input.readOnly);
}

function isNestedEscapeScopeEvent(event, dialogTarget) {
    if (!dialogTarget || typeof event.target?.closest !== "function") return false;

    const scope = event.target.closest(ESCAPE_SCOPE_SELECTOR);

    return Boolean(scope && scope !== dialogTarget && dialogTarget.contains(scope));
}

function lockBodyScroll(classes) {
    if (bodyScrollLock.count === 0) {
        bodyScrollLock.body = document.body;
        rememberSnapshotState(document.body, { styles: ["padding-inline-end"] });
        const style = document.body.style;
        bodyScrollLock.paddingInlineEnd = style.paddingInlineEnd;
        bodyScrollLock.paddingInlineEndPriority = style.getPropertyPriority("padding-inline-end");
        const properties = Array.from({ length: style.length }, (_, index) => style.item(index));
        const paddingInlineEndIndex = properties.indexOf("padding-inline-end");
        bodyScrollLock.trailingPaddingProperties = paddingInlineEndIndex === -1
            ? []
            : properties.slice(paddingInlineEndIndex + 1).filter((property) => property === "padding" || property.startsWith("padding-"));

        const clientWidth = document.documentElement.clientWidth;
        const scrollbarWidth = clientWidth > 0 ? Math.max(0, window.innerWidth - clientWidth) : 0;
        if (scrollbarWidth > 0) {
            const currentPadding = getComputedStyle(document.body).paddingInlineEnd.trim() || "0px";
            document.body.style.setProperty("padding-inline-end", `calc(${currentPadding} + ${scrollbarWidth}px)`, "important");
        }
    }

    for (const className of new Set(classes)) {
        rememberSnapshotState(document.body, { classes: [className] });
        const entry = bodyScrollLock.classes.get(className) ?? {
            count: 0,
            preexisting: document.body.classList.contains(className),
        };
        entry.count++;
        bodyScrollLock.classes.set(className, entry);
        document.body.classList.add(className);
    }

    bodyScrollLock.count++;
}

function unlockBodyScroll(classes) {
    if (bodyScrollLock.count === 0) return;
    // Stimulus can disconnect the old overlay after Turbo has replaced document.body.
    const body = bodyScrollLock.body;

    bodyScrollLock.count--;
    for (const className of new Set(classes)) {
        const entry = bodyScrollLock.classes.get(className);
        if (!entry) continue;

        entry.count--;
        if (entry.count > 0) continue;

        if (!entry.preexisting) body.classList.remove(className);
        forgetSnapshotState(body, { classes: [className] });
        bodyScrollLock.classes.delete(className);
    }
    if (bodyScrollLock.count > 0) return;

    const style = body.style;
    if (bodyScrollLock.paddingInlineEnd) {
        style.setProperty("padding-inline-end", bodyScrollLock.paddingInlineEnd, bodyScrollLock.paddingInlineEndPriority ?? "");
    } else {
        style.removeProperty("padding-inline-end");
    }
    // CSSOM moves the restored logical declaration last, so replay padding declarations that originally followed it.
    for (const property of bodyScrollLock.trailingPaddingProperties) {
        const value = style.getPropertyValue(property);
        if (value === "") continue;

        const priority = style.getPropertyPriority(property);
        style.removeProperty(property);
        style.setProperty(property, value, priority);
    }
    bodyScrollLock.paddingInlineEnd = null;
    bodyScrollLock.paddingInlineEndPriority = null;
    bodyScrollLock.trailingPaddingProperties = [];
    forgetSnapshotState(body, { styles: ["padding-inline-end"] });
    bodyScrollLock.body = null;
}
