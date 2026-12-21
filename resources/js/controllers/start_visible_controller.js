// @hotwire-package
import { Controller } from "@hotwired/stimulus";

// The controller loader imports a controller, and the library it imports, only when its identifier appears in
// data-controller. This controller adds the identifiers it holds once the element nears the screen, so a map, chart or
// carousel further down the page loads when it is about to be seen.
export default class extends Controller {
    static values = {
        controller: String,
        margin: { type: String, default: "300px" },
    };

    connect() {
        // A morph would restore the server's data-controller, without the started controllers, and tear them down.
        this.onMorphAttribute = (event) => {
            if (event.target === this.element && event.detail?.attributeName === "data-controller" && this.started) {
                event.preventDefault();
            }
        };
        this.element.addEventListener("turbo:before-morph-attribute", this.onMorphAttribute);

        if (this.started || this.identifiers.length === 0) return;

        if (typeof IntersectionObserver !== "function") {
            this.start();

            return;
        }

        this.observer = new IntersectionObserver(
            (entries) => {
                if (entries.some((entry) => entry.isIntersecting)) this.start();
            },
            { rootMargin: this.marginValue },
        );
        this.observer.observe(this.element);
    }

    disconnect() {
        this.element.removeEventListener("turbo:before-morph-attribute", this.onMorphAttribute);
        this.observer?.disconnect();
        this.observer = null;
    }

    start() {
        this.observer?.disconnect();
        this.observer = null;
        if (this.started) return;

        const current = this.tokens;
        const missing = this.identifiers.filter((identifier) => !current.includes(identifier));
        this.element.setAttribute("data-controller", [...current, ...missing].join(" "));
        this.dispatch("started", { detail: { controllers: this.identifiers } });
    }

    get started() {
        const current = this.tokens;

        return this.identifiers.length > 0 && this.identifiers.every((identifier) => current.includes(identifier));
    }

    get identifiers() {
        return this.controllerValue.split(/\s+/).filter(Boolean);
    }

    get tokens() {
        return (this.element.getAttribute("data-controller") ?? "").split(/\s+/).filter(Boolean);
    }
}
