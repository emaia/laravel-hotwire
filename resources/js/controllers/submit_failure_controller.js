// @hotwire-package
import { Controller } from "@hotwired/stimulus";
import { watchSubmitFailures } from "./_submit_failure.js";

// Turbo shows nothing when a submission gets no answer it can render. This element, inside the form, appears in that
// case and hides on the next send; see _submit_failure.js for what counts as a failure.
export default class extends Controller {
    connect() {
        const form = this.element.closest("form");
        if (!form) return;

        this.stop = watchSubmitFailures(form, {
            accepts: (submitted) => submitted === form,
            onStart: () => this.hide(),
            onFailure: (_, detail) => {
                this.show();
                this.dispatch("failed", { detail });
            },
        });
    }

    disconnect() {
        this.stop?.();
        this.stop = null;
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
