// @hotwire-package
import * as Turbo from "@hotwired/turbo";
import { Controller } from "@hotwired/stimulus";

// prettier-ignore
export default class extends Controller {
    connect() {
        this.showProgressBar = (event) => {
            if (isPrefetchRequest(event)) {
                return;
            }

            if (Turbo.session.adapter.progressBar) {
                Turbo.session.adapter.progressBar.show();
            }
        };

        this.hideProgressBar = () => {
            if (Turbo.session.adapter.progressBar) {
                Turbo.session.adapter.progressBar.hide();
            }
        };

        document.addEventListener("turbo:before-fetch-request", this.showProgressBar);
        document.addEventListener("turbo:frame-render", this.hideProgressBar);
        document.addEventListener("turbo:before-stream-render", this.hideProgressBar);
    }

    disconnect() {
        document.removeEventListener("turbo:before-fetch-request", this.showProgressBar);
        document.removeEventListener("turbo:frame-render", this.hideProgressBar);
        document.removeEventListener("turbo:before-stream-render", this.hideProgressBar);
    }
}

function isPrefetchRequest(event) {
    const purpose = headerValue(event.detail?.fetchOptions?.headers, "x-sec-purpose");

    return String(purpose ?? "").split(";")[0].trim().toLowerCase() === "prefetch";
}

function headerValue(headers, name) {
    if (!headers) {
        return undefined;
    }

    if (typeof Headers !== "undefined" && headers instanceof Headers) {
        return headers.get(name);
    }

    const key = Object.keys(headers).find((candidate) => candidate.toLowerCase() === name);

    return key === undefined ? undefined : headers[key];
}
