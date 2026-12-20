// @hotwire-package
import { Controller } from "@hotwired/stimulus";

// Turbo shows nothing when a submission gets no answer it can render: no network, a timeout, or an error response
// without HTML. This element appears in those cases and stays hidden otherwise, including when Turbo renders the
// server's error page or the form again with its validation errors.
export default class extends Controller {
    connect() {
        this.form = this.element.closest("form");
        if (!this.form) return;

        this.onStart = (event) => {
            if (event.target !== this.form) return;

            this.submission = event.detail?.formSubmission ?? null;
            this.hide();
        };
        this.onEnd = (event) => {
            if (event.target !== this.form) return;

            const submission = event.detail?.formSubmission ?? null;
            // A submission replaced by a newer one ends aborted, which is not a failure.
            if (this.submission && submission && submission !== this.submission) return;

            this.submission = null;
            void this.settle(event.detail ?? {});
        };
        this.form.addEventListener("turbo:submit-start", this.onStart);
        this.form.addEventListener("turbo:submit-end", this.onEnd);
    }

    disconnect() {
        this.form?.removeEventListener("turbo:submit-start", this.onStart);
        this.form?.removeEventListener("turbo:submit-end", this.onEnd);
        this.form = null;
    }

    async settle({ success, fetchResponse, error }) {
        if (success) return this.hide();

        const rendered = fetchResponse?.isHTML ? Boolean(await fetchResponse.responseHTML) : false;
        if (rendered || this.submission) return;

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
