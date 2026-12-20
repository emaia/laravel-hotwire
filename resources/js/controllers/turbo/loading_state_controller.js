// @hotwire-package
import { Controller } from "@hotwired/stimulus";
import { fetchedFrameId } from "../_frame_events.js";

const ATTRIBUTE = "data-loading";

// Turbo's own busy marks are not enough for styling a frame that loads: they end before the new content renders, and an
// advance or replace visit sets them again on <html> while it promotes the frame, so a dimmed list blinks twice. This
// marks the frame from its request until its new content is on the page or the request has failed.
export default class extends Controller {
    connect() {
        this.onFetch = (event) => {
            if (fetchedFrameId(event) !== this.element.id) return;

            this.request = (this.request ?? 0) + 1;
            this.element.setAttribute(ATTRIBUTE, "");
        };
        // Turbo renders nothing, and fires nothing, for a frame response without HTML, such as an empty 404 or 500.
        this.onFetchResponse = (event) => {
            if (event.target === this.element) this.#doneUnlessRendering(event.detail?.fetchResponse);
        };
        this.onRendered = (event) => {
            if (event.target === this.element) this.#done();
        };
        this.onFetchError = (event) => {
            if (fetchedFrameId(event) === this.element.id) this.#done();
        };
        // A submission answered with a Turbo Stream or an empty body never renders the frame.
        this.onSubmitEnd = (event) => {
            const request = event.detail?.formSubmission?.fetchRequest;
            if (fetchedFrameId({ detail: { request } }) !== this.element.id) return;
            this.#doneUnlessRendering(event.detail.fetchResponse);
        };
        // Leaving while the frame loads must not cache it dimmed: back in history no request is left to clear it.
        this.onBeforeCache = () => this.#done();

        document.addEventListener("turbo:before-fetch-request", this.onFetch);
        document.addEventListener("turbo:before-fetch-response", this.onFetchResponse);
        document.addEventListener("turbo:frame-render", this.onRendered);
        document.addEventListener("turbo:frame-missing", this.onRendered);
        document.addEventListener("turbo:fetch-request-error", this.onFetchError);
        document.addEventListener("turbo:submit-end", this.onSubmitEnd);
        document.addEventListener("turbo:before-cache", this.onBeforeCache);
    }

    disconnect() {
        document.removeEventListener("turbo:before-fetch-request", this.onFetch);
        document.removeEventListener("turbo:before-fetch-response", this.onFetchResponse);
        document.removeEventListener("turbo:frame-render", this.onRendered);
        document.removeEventListener("turbo:frame-missing", this.onRendered);
        document.removeEventListener("turbo:fetch-request-error", this.onFetchError);
        document.removeEventListener("turbo:submit-end", this.onSubmitEnd);
        document.removeEventListener("turbo:before-cache", this.onBeforeCache);
        this.#done();
    }

    async #doneUnlessRendering(fetchResponse) {
        const request = this.request;
        const html = fetchResponse?.isHTML ? await fetchResponse.responseHTML : null;

        // A newer request may have marked the frame again while the body was read.
        if (!html && request === this.request) this.#done();
    }

    #done() {
        this.element.removeAttribute(ATTRIBUTE);
    }
}
