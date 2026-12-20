// @hotwire-package
import { Controller } from "@hotwired/stimulus";
import { fetchedFrameId } from "../_frame_events.js";

// A link that loads other results into the frame (a page, a filter chip) leaves the visitor at the bottom of the old
// list. This brings the top of the frame into view once the new content renders, and moves the focus there when the
// clicked link went away with the old content. Form submissions, polling and src changes keep the scroll position.
export default class extends Controller {
    static values = { selector: String };

    connect() {
        this.onClick = (event) => {
            if (this.#targetsFrame(event)) this.linkClicked = true;
        };
        this.onFetch = (event) => {
            if (fetchedFrameId(event) !== this.element.id) return;
            // Frame visits fetch on the frame element; submissions fetch on their form.
            this.scrollOnRender = this.linkClicked === true && event.target === this.element;
            this.linkClicked = false;
        };
        this.onRender = (event) => {
            if (event.target !== this.element || !this.scrollOnRender) return;
            this.scrollOnRender = false;
            this.#reveal();
        };
        document.addEventListener("click", this.onClick);
        document.addEventListener("turbo:before-fetch-request", this.onFetch);
        this.element.addEventListener("turbo:frame-render", this.onRender);
    }

    disconnect() {
        document.removeEventListener("click", this.onClick);
        document.removeEventListener("turbo:before-fetch-request", this.onFetch);
        this.element.removeEventListener("turbo:frame-render", this.onRender);
        cancelAnimationFrame(this.frame);
    }

    #targetsFrame(event) {
        if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return false;

        const link = event.target.closest?.("a[href]");
        if (!link || link.hasAttribute("download") || link.closest('[data-turbo="false"]')) return false;
        if (link.getAttribute("href").startsWith("#")) return false;
        if (link.target && link.target !== "_self") return false;

        const frame = link.closest("turbo-frame");
        const target = link.getAttribute("data-turbo-frame") || frame?.getAttribute("target") || frame?.id;

        return target === this.element.id;
    }

    #reveal() {
        const target = this.#scrollTarget();
        if (!target) return;

        const margin = parseFloat(getComputedStyle(target).scrollMarginTop) || 0;
        // Only upwards: a frame whose top is already on screen stays where it is.
        if (target.getBoundingClientRect().top < margin) target.scrollIntoView({ block: "start", behavior: "instant" });

        // After the frame's other controllers, which may restore a focus of their own.
        this.frame = requestAnimationFrame(() => {
            this.frame = requestAnimationFrame(() => this.#focus(target));
        });
    }

    #scrollTarget() {
        let target = this.element;
        try {
            target = this.selectorValue ? this.element.querySelector(this.selectorValue) : this.element;
        } catch {
            // An invalid selector falls back to the frame instead of breaking the navigation.
        }

        // A frame laid out with display: contents has no box to scroll to; use its first child that has one.
        while (target && getComputedStyle(target).display === "contents") target = target.firstElementChild;

        return target;
    }

    #focus(target) {
        const active = document.activeElement;
        if (!target.isConnected || (active && active !== document.body)) return;

        if (!target.matches("a[href], button, input, select, textarea, [tabindex]")) target.setAttribute("tabindex", "-1");
        target.focus({ preventScroll: true });
    }
}
