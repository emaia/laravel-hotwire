// @hotwire-package
import { Controller } from "@hotwired/stimulus";
import { submissionFrameId } from "./_frame_events.js";

// Turbo shows nothing when a submission gets no answer it can render: no network, a timeout, an error response
// without HTML, or, for a form that targets a Turbo Frame, a page without that frame. This element appears in those
// cases and stays hidden otherwise, including when Turbo renders the server's error page or the form again with its
// validation errors.
export default class extends Controller {
    connect() {
        this.form = this.element.closest("form");
        if (!this.form) return;

        this.onStart = (event) => {
            if (event.target !== this.form) return;

            this.submission = event.detail?.formSubmission ?? null;
            this.frameId = submissionFrameId(this.form, event);
            this.pendingFrame = null;
            this.hide();
        };
        this.onEnd = (event) => {
            if (event.target !== this.form) return;

            const detail = event.detail ?? {};
            const submission = detail.formSubmission ?? null;
            if (this.submission && submission && submission !== this.submission) return;
            // Turbo ends a submission it cancelled, for a newer one or a visit, without a result.
            if (!("success" in detail) && !detail.fetchResponse && !detail.error) return;

            this.submission = null;
            void this.settle(detail);
        };
        // Turbo renders nothing for a frame response without the frame unless the app takes over turbo:frame-missing.
        this.onFrameMissing = (event) => {
            if (!this.pendingFrame || event.target?.id !== this.pendingFrame.frameId) return;

            const pending = this.pendingFrame;
            this.pendingFrame = null;
            queueMicrotask(() => {
                if (!event.defaultPrevented && !this.submission) this.fail(pending.detail);
            });
        };
        this.onFrameRender = (event) => {
            if (this.pendingFrame && event.target?.id === this.pendingFrame.frameId) this.pendingFrame = null;
        };
        this.form.addEventListener("turbo:submit-start", this.onStart);
        this.form.addEventListener("turbo:submit-end", this.onEnd);
        document.addEventListener("turbo:frame-missing", this.onFrameMissing);
        document.addEventListener("turbo:frame-render", this.onFrameRender);
    }

    disconnect() {
        this.form?.removeEventListener("turbo:submit-start", this.onStart);
        this.form?.removeEventListener("turbo:submit-end", this.onEnd);
        document.removeEventListener("turbo:frame-missing", this.onFrameMissing);
        document.removeEventListener("turbo:frame-render", this.onFrameRender);
        this.form = null;
    }

    async settle(detail) {
        if (detail.success) return this.hide();

        const frameId = this.frameId;
        if (frameId && detail.fetchResponse?.isHTML) this.pendingFrame = { frameId, detail };

        let html = null;
        try {
            html = detail.fetchResponse?.isHTML ? await detail.fetchResponse.responseHTML : null;
        } catch {
            // A body cut off after the headers left nothing to render, as with no network.
        }
        if (this.submission) return;

        if (!html) {
            this.pendingFrame = null;
            this.fail(detail);
        }
    }

    fail({ fetchResponse, error }) {
        this.show();
        this.dispatch("failed", { detail: { fetchResponse: fetchResponse ?? null, error: error ?? null } });
    }

    show() {
        this.element.hidden = false;
        // Re-inserting the content makes screen readers announce the alert again on a second failure.
        this.element.replaceChildren(...this.element.childNodes);
    }

    hide() {
        this.element.hidden = true;
    }
}
