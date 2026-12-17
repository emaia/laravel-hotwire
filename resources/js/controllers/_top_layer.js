// @hotwire-package
import { rememberSnapshotState } from "./_snapshot.js";

const ORIGINAL_POPOVER_ATTRIBUTE = "data-hotwire-top-layer-popover";
const ABSENT_POPOVER = "__hotwire_absent__";
const topLayers = [];

export function createTopLayer(element, { enabled = true, suppressAutofocus = false } = {}) {
    if (element?.hasAttribute("data-hotwire-top-layer") && element.getAttribute("popover") === "manual") {
        const originalPopover = element.getAttribute(ORIGINAL_POPOVER_ATTRIBUTE);
        element.removeAttribute("data-hotwire-top-layer");
        element.removeAttribute(ORIGINAL_POPOVER_ATTRIBUTE);
        if (originalPopover && originalPopover !== ABSENT_POPOVER) {
            element.setAttribute("popover", originalPopover);
        } else {
            element.removeAttribute("popover");
        }
    }

    rememberSnapshotState(element, { attributes: ["popover", "data-hotwire-top-layer", ORIGINAL_POPOVER_ATTRIBUTE] });
    const supported = Boolean(
        enabled &&
        element &&
        typeof element.showPopover === "function" &&
        typeof element.hidePopover === "function",
    );

    let shown = false;
    let previousPopover = null;
    const entry = { raise, element };

    function show(position = null) {
        if (!supported || shown) return;
        if (!showNative()) return;

        removeEntry();
        const index = Number.isInteger(position) && position >= 0
            ? Math.min(position, topLayers.length)
            : topLayers.length;
        topLayers.splice(index, 0, entry);
        topLayers.slice(index + 1).forEach((topLayer) => topLayer.raise());
    }

    function showNative() {
        previousPopover = element.getAttribute("popover");
        element.setAttribute(ORIGINAL_POPOVER_ATTRIBUTE, previousPopover ?? ABSENT_POPOVER);
        element.setAttribute("popover", "manual");
        element.setAttribute("data-hotwire-top-layer", "");

        try {
            showPopover();
            shown = true;
        } catch (_error) {
            restoreAttributes();

            return false;
        }

        notifyShown();

        return true;
    }

    function hide() {
        if (shown) hideNative();
        removeEntry();
    }

    function restore() {
        // A raise that failed while the element was detached keeps the entry but
        // clears `shown`, so retention — not `shown` — decides what to restore.
        if (!supported || topLayers.indexOf(entry) < 0) return;

        if (!shown) {
            if (!showNative()) return;
        } else {
            let restored = false;

            try {
                if (!element.matches(":popover-open")) {
                    showPopover();
                    restored = true;
                }
            } catch (_error) {
                // The element may not have reconnected yet.

                return;
            }

            if (restored) notifyShown();
        }

        const index = topLayers.indexOf(entry);
        if (index >= 0) topLayers.slice(index + 1).forEach((topLayer) => topLayer.raise());
    }

    function hideNative() {
        if (!shown) return;

        try {
            element.hidePopover();
        } catch (_error) {
            // The element may already have been hidden by the browser or removed.
        }

        shown = false;
        restoreAttributes();
    }

    function showPopover() {
        const autofocusElements = suppressAutofocus
            ? [element, ...element.querySelectorAll("[autofocus]")].filter((candidate) =>
                  candidate.hasAttribute("autofocus"),
              )
            : [];
        const autofocusValues = autofocusElements.map((candidate) => candidate.getAttribute("autofocus"));
        autofocusElements.forEach((candidate) => candidate.removeAttribute("autofocus"));

        try {
            element.showPopover();
        } finally {
            autofocusElements.forEach((candidate, index) => {
                candidate.setAttribute("autofocus", autofocusValues[index]);
            });
        }
    }

    function cleanup() {
        hide();
    }

    function bringToFront() {
        if (shown) {
            hideNative();
            removeEntry();
        }

        show();
    }

    function raise() {
        if (!shown) return;

        hideNative();
        if (!showNative() && element.isConnected) removeEntry();
    }

    /** Report whether a layer that entered after this one matches the predicate, and so paints above it. */
    function hasLayerAbove(predicate) {
        const index = topLayers.indexOf(entry);

        return index >= 0 && topLayers.slice(index + 1).some((topLayer) => predicate(topLayer.element));
    }

    function removeEntry() {
        const index = topLayers.indexOf(entry);
        if (index >= 0) topLayers.splice(index, 1);
    }

    function restoreAttributes() {
        element.removeAttribute("data-hotwire-top-layer");
        element.removeAttribute(ORIGINAL_POPOVER_ATTRIBUTE);

        if (previousPopover === null) {
            element.removeAttribute("popover");
        } else {
            element.setAttribute("popover", previousPopover);
        }

        previousPopover = null;
    }

    function notifyShown() {
        document.dispatchEvent(new CustomEvent("hotwire:top-layer:show", {
            detail: { element },
        }));
    }

    return {
        get isShown() { return shown; },
        get isSupported() { return supported; },
        get position() { return topLayers.indexOf(entry); },
        hasLayerAbove,
        show,
        hide,
        restore,
        bringToFront,
        cleanup,
    };
}
