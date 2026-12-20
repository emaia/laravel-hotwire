// @hotwire-package
import { Controller } from "@hotwired/stimulus";

import { listenForCommands, syncInvokers } from "./_commands.js";
import { createOverlay } from "./_overlay.js";
import { createFrameOverlay } from "./_frame_overlay.js";
import { createOverlayPresentation } from "./_overlay_presentation.js";
import { createOverlayHost, dismissOverlayInstance } from "./_overlay_host.js";

export default class DrawerController extends Controller {
    static targets = ["trigger", "modal", "backdrop", "dialog", "dynamicContent", "loadingTemplate"];

    static classes = ["lockScroll"];

    static values = {
        lockScroll: { type: Boolean, default: true },
        closeOnEscape: { type: Boolean, default: true },
        closeOnClickOutside: { type: Boolean, default: true },
        initialFocus: { type: String, default: "auto" },
        closeWhen: { type: String, default: "" },
    };

    overlay = null;
    frameOverlay = null;
    frameHost = null;
    triggerElement = null;
    connected = false;
    hasConnected = false;
    overlayRefreshQueued = false;
    framePresentation = createOverlayPresentation(this);
    closeOverlayHandler = () => this.close(undefined, "stream");

    get isOpen() {
        return this.overlay?.isOpen ?? false;
    }

    connect() {
        this.connected = true;
        this.#setupOverlay(false, null, null, !this.hasConnected);
        this.element.addEventListener("hotwire:overlay-close", this.closeOverlayHandler);
        this.stopCommands = listenForCommands(this.element, {
            open: (source) => this.#openFrom(source),
            close: () => this.close(undefined, "command"),
            isOpen: () => this.isOpen || Boolean(this.overlay?.isOpening),
        });
        this.frameHost = createOverlayHost(this);
        this.hasConnected = true;
    }

    disconnect() {
        this.connected = false;
        this.overlayRefreshQueued = false;
        this.frameHost?.cleanup();
        this.frameHost = null;
        this.element.removeEventListener("hotwire:overlay-close", this.closeOverlayHandler);
        this.stopCommands?.();
        this.stopCommands = null;
        this.frameOverlay?.cleanup();
        this.frameOverlay = null;
        this.overlay?.cleanup();
        this.overlay = null;
    }

    modalTargetConnected() {
        this.#queueOverlayRefresh();
    }

    modalTargetDisconnected() {
        this.#queueOverlayRefresh();
    }

    backdropTargetConnected() {
        this.#queueOverlayRefresh();
    }

    backdropTargetDisconnected() {
        this.#queueOverlayRefresh();
    }

    dialogTargetConnected() {
        this.#queueOverlayRefresh();
    }

    dialogTargetDisconnected() {
        this.#queueOverlayRefresh();
    }

    #setupOverlay(forceOpen = false, stackPosition = null, topLayerPosition = null, focusExisting = false) {
        this.overlay = createOverlay(this, {
            modalTarget: this.modalTarget,
            backdropTarget: this.hasBackdropTarget ? this.backdropTarget : null,
            dialogTarget: this.dialogTarget,
            lockScrollClasses: this.lockScrollClasses,
            lockScroll: this.lockScrollValue,
            closeOnEscape: this.closeOnEscapeValue,
            initialFocus: () => this.initialFocusValue,
            initialFocusFallback: () => this.modalTarget,
            escapeCapture: true,
            stopEscapePropagation: true,
            onEscape: () => this.close(undefined, "user"),
            onOpen: () => {
                syncInvokers(this.element, true);
                this.dispatch("opened", { detail: { trigger: this.triggerElement ?? null } });
            },
            onClose: (source) => {
                syncInvokers(this.element, false);
                this.dispatch("closed", { detail: { source } });
                this.frameOverlay?.handleOverlayClosed();
            },
            getTriggerElement: () => this.triggerElement,
            stateMirrors: [this.element],
            closeWhen: this.closeWhenValue || null,
            requestClose: () => this.close(undefined, "command"),
        });

        this.frameOverlay ??= createFrameOverlay(this);

        if (forceOpen) {
            this.overlay.setOpen({ notify: false, stackPosition, topLayerPosition });
        } else if (this.modalTarget.dataset.state === "open" && !this.modalTarget.hidden) {
            this.overlay.setOpen({ focus: focusExisting });
        }
    }

    open(event) {
        if (event?.defaultPrevented && event.currentTarget?.matches?.("a[href][data-turbo-frame]")) return;
        if (event && (event.ctrlKey || event.metaKey || event.shiftKey)) return;
        if (event && event.button !== undefined && event.button !== 0) return;
        if (this.isOpen) return;

        this.triggerElement = event?.currentTarget ?? event?.target ?? document.activeElement;
        return this.overlay?.open();
    }

    close(event, source = event ? "user" : "programmatic") {
        this.frameOverlay?.markDismissedWhileLoading();
        dismissOverlayInstance(this);
        return this.overlay?.close({ source });
    }

    // A command carries its source instead of an event, and opens even when the source is outside the drawer.
    #openFrom(source) {
        if (this.isOpen) return;

        this.triggerElement = source ?? document.activeElement;

        return this.overlay?.open();
    }

    toggle(event) {
        this.isOpen ? this.close(event) : this.open(event);
    }

    clickOutside(event) {
        if (!this.closeOnClickOutsideValue || !this.isOpen) return;
        if (!this.overlay?.isTop) return;
        if (this.dialogTarget.contains(event.target)) return;

        this.close(event);
    }

    closeForCache() {
        this.frameOverlay?.resetPresentation();
        this.frameOverlay?.clearContent();
        this.overlay?.closeNow({ restoreFocus: false });
    }

    #queueOverlayRefresh() {
        if (!this.connected) return;

        if (this.overlayRefreshQueued) return;

        this.overlayRefreshQueued = true;
        queueMicrotask(() => {
            this.overlayRefreshQueued = false;
            if (!this.connected) return;
            if (this.overlay?.isOpening || this.overlay?.isClosing) {
                void this.overlay.settled.then(
                    () => this.#queueOverlayRefresh(),
                    () => this.#queueOverlayRefresh(),
                );

                return;
            }

            const reopen = this.overlay?.isOpen ?? false;
            const stackPosition = this.overlay?.stackPosition ?? -1;
            const topLayerPosition = this.overlay?.topLayerPosition ?? -1;
            this.overlay?.cleanup();
            this.overlay = null;
            if (!this.hasModalTarget || !this.hasDialogTarget) return;

            this.#setupOverlay(reopen, stackPosition, topLayerPosition);
            this.frameOverlay?.refresh();
        });
    }
}
