// @hotwire-package
import { Controller } from "@hotwired/stimulus";

import { createToaster, flushPending, isDetached } from "./_toaster.js";
import { createTopLayer } from "./_top_layer.js";
import { watchSubmitFailures } from "./_submit_failure.js";

export default class extends Controller {
    static targets = ["template"];

    static values = {
        autoDisconnect: { type: Boolean, default: false },
        className: { type: String, default: "" },
        closeButton: { type: Boolean, default: true },
        containerAriaLabel: { type: String, default: "" },
        duration: { type: Number, default: 4000 },
        expand: { type: Boolean, default: false },
        position: { type: String, default: "bottom-center" },
        visibleToasts: { type: Number, default: 3 },
        submitFailures: { type: Boolean, default: false },
        submitFailureTitle: { type: String, default: "Could not send" },
        submitFailureMessage: { type: String, default: "Check your connection and try again." },
    };

    #topLayer;

    connect() {
        if (isStale(window.toaster)) {
            window.toaster.destroy();
            window.toaster = null;
        }

        if (!isToaster(window.toaster)) {
            window.toaster = this.createToaster(this.#buildOptions());
        }

        if (window.toaster.element === this.element) {
            this.#topLayer = createTopLayer(this.element);
            this.#topLayer.show();
            document.addEventListener("hotwire:top-layer:show", this.#handleTopLayerShow);
            if (this.submitFailuresValue) this.#watchSubmitFailures();
        }

        flushPending();
    }

    createToaster(options) {
        return createToaster(this.element, this.templateTargets[0] ?? null, options);
    }

    disconnect() {
        this.stopSubmitFailures?.();
        this.stopSubmitFailures = null;
        document.removeEventListener("hotwire:top-layer:show", this.#handleTopLayerShow);
        this.#topLayer?.cleanup();
        this.#topLayer = null;

        if (this.autoDisconnectValue && isToaster(window.toaster) && window.toaster.element === this.element) {
            window.toaster.destroy();
            window.toaster = null;
        }
    }

    // Every form on the page reports a submission that got no answer, except the ones with a notice of their own.
    #watchSubmitFailures() {
        this.stopSubmitFailures = watchSubmitFailures(document, {
            accepts: (form) => !form.querySelector('[data-controller~="submit-failure"]'),
            onFailure: () => {
                if (window.toaster?.element !== this.element) return;

                window.toaster.error(this.submitFailureTitleValue, { description: this.submitFailureMessageValue });
            },
        });
    }

    #handleTopLayerShow = (event) => {
        if (event.detail?.element === this.element) return;

        this.#topLayer?.bringToFront();
    };

    #buildOptions() {
        return {
            className: this.classNameValue,
            closeButton: this.closeButtonValue,
            containerAriaLabel: this.containerAriaLabelValue,
            duration: this.durationValue,
            expand: this.expandValue,
            position: this.positionValue,
            visibleToasts: this.visibleToastsValue,
        };
    }
}

function isToaster(value) {
    return Boolean(value) && typeof value.destroy === "function" && value.destroyed !== true;
}

function isStale(value) {
    return isToaster(value) && isDetached(value);
}
