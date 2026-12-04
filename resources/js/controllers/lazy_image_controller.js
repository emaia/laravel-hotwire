// @hotwire-package
import { Controller } from "@hotwired/stimulus";
import { rememberSnapshotState } from "./_snapshot.js";

export default class extends Controller {
    static targets = ["image", "announcement"];
    static values = {
        url: String,
        alt: { type: String, default: "" },
        interval: { type: Number, default: 3000 },
        width: { type: Number, default: 0 },
        height: { type: Number, default: 0 },
        maxAttempts: { type: Number, default: 20 },
        imgClass: { type: String, default: "" },
        sources: { type: Array, default: [] },
        timeout: Number,
    };

    connect() {
        this.connected = true;
        this.managed = this.hasImageTarget && this.hasAnnouncementTarget;
        if (this.managed) {
            rememberSnapshotState(this.element, { attributes: ["data-state", "data-lazy-image-active"] });
            this.element.addEventListener("turbo:before-morph-attribute", this.keepRuntimeAttribute);
            this.element.addEventListener("turbo:morph-element", this.retryAfterMorph);
        }
        this.syncSource();
    }

    disconnect() {
        this.connected = false;
        this.stop();
        this.element.removeEventListener("turbo:before-morph-attribute", this.keepRuntimeAttribute);
        this.element.removeEventListener("turbo:morph-element", this.retryAfterMorph);
    }

    urlValueChanged() {
        if (this.connected) this.syncSource();
    }

    imageTargetConnected() {
        if (this.connected && this.managed) this.syncSource();
    }

    imageTargetDisconnected() {
        if (this.connected && this.managed) this.syncSource();
    }

    // Keep the live result through morphs; URL changes still start a new run.
    keepRuntimeAttribute = (event) => {
        const { attributeName } = event.detail;
        if (
            (event.target === this.element && ["data-state", "data-lazy-image-active"].includes(attributeName)) ||
            (event.target === this.result?.image && attributeName === "src")
        ) event.preventDefault();
    };

    retryAfterMorph = (event) => {
        if (event.target !== this.element || this.element.dataset.state !== "unavailable") return;
        this.result = null;
        this.syncSource();
    };

    syncSource() {
        const url = this.urlValue;
        const image = this.hasImageTarget ? this.imageTarget : null;
        if (this.run?.url === url && this.run.image === image) return;
        if (this.managed && this.result?.url === url && this.result.image === image) return;

        this.stop();
        this.result = null;
        if (this.managed && !image) return;

        const run = { url, image, attempts: 0, deadline: Infinity };
        this.run = run;
        if (this.managed) {
            this.element.dataset.state = "loading";
            image.removeAttribute("src");
            if (this.hasAnnouncementTarget) this.announcementTarget.textContent = "";
            if (!this.isImageURL(url)) return this.unavailable(run, "invalid-source");
            this.element.setAttribute("data-lazy-image-active", "");
        }
        if (this.hasTimeoutValue) {
            run.deadline = performance.now() + this.timeoutValue;
            run.timeout = setTimeout(() => this.unavailable(run, "timeout"), this.timeoutValue);
        }
        this.poll();
    }

    poll() {
        const run = this.run;
        if (!this.isCurrent(run)) return;
        if (performance.now() >= run.deadline) return this.unavailable(run, "timeout");
        run.attempts++;

        const probe = new Image();
        run.probe = probe;
        if (this.managed) rememberSnapshotState(probe, { attributes: ["src"] });
        probe.onload = () => void this.loaded(run, probe);
        probe.onerror = () => this.failed(run, probe);
        probe.src = run.url;
    }

    async loaded(run, probe) {
        if (!this.isCurrent(run) || run.probe !== probe) return;
        if (this.managed) {
            try {
                await probe.decode();
            } catch (_) {
                this.failed(run, probe);
                return;
            }
            if (!this.isCurrent(run) || run.probe !== probe) return;
        }
        if (performance.now() >= run.deadline) return this.unavailable(run, "timeout");

        this.stop({ keepSource: true });
        if (!this.managed) return this.renderLegacyImage(run.url);

        // Promote the decoded node without assigning its URL again. Read metadata from the live
        // placeholder so changes made while the request was in flight aren't lost.
        for (const { name, value } of run.image.attributes) {
            if (name !== "src" && name !== "data-hotwire-snapshot") probe.setAttribute(name, value);
        }
        this.result = { url: run.url, image: probe };
        run.image.replaceWith(probe);
        this.element.dataset.state = "ready";
        this.dispatch("ready", { detail: { src: run.url, image: probe } });
    }

    failed(run, probe) {
        if (!this.isCurrent(run) || run.probe !== probe) return;
        this.releaseProbe(run);
        if (performance.now() >= run.deadline) return this.unavailable(run, "timeout");
        if (!(run.attempts < this.maxAttemptsValue)) return this.unavailable(run, "attempts-exhausted");

        run.retry = this.setRetryTimer(() => {
            run.retry = undefined;
            if (this.isCurrent(run)) this.poll();
        }, this.intervalValue);
    }

    unavailable(run, reason) {
        if (!this.isCurrent(run)) return;
        this.stop();
        if (!this.managed) return;

        this.result = { url: run.url, image: run.image };
        this.element.dataset.state = "unavailable";
        if (this.hasAnnouncementTarget) this.announcementTarget.textContent = this.announcementTarget.dataset.message;
        this.dispatch("unavailable", { detail: { src: run.url, reason } });
    }

    isCurrent(run) {
        return run &&
            this.run === run &&
            this.connected &&
            this.element.isConnected &&
            this.urlValue === run.url &&
            (!this.managed || (this.hasImageTarget && this.imageTarget === run.image));
    }

    isImageURL(url) {
        try {
            return url.trim() !== "" && ["https:", "http:"].includes(new URL(url, this.element.baseURI).protocol);
        } catch (_) {
            return false;
        }
    }

    stop({ keepSource = false } = {}) {
        const run = this.run;
        this.run = null;
        if (!run) return;
        if (run.retry !== undefined) this.clearRetryTimer(run.retry);
        clearTimeout(run.timeout);
        this.releaseProbe(run, keepSource);
        if (this.managed) this.element.removeAttribute("data-lazy-image-active");
    }

    releaseProbe(run, keepSource = false) {
        if (!run.probe) return;
        run.probe.onload = run.probe.onerror = null;
        if (!keepSource) run.probe.removeAttribute("src");
        run.probe = null;
    }

    renderLegacyImage(url) {
        const document = this.element.ownerDocument;
        this.element.replaceChildren();
        for (const { media, srcset } of this.sourcesValue) {
            const source = document.createElement("source");
            source.media = media;
            source.srcset = srcset;
            this.element.appendChild(source);
        }

        const image = document.createElement("img");
        image.src = url;
        image.alt = this.altValue;
        if (this.widthValue) image.width = this.widthValue;
        if (this.heightValue) image.height = this.heightValue;
        if (this.imgClassValue) image.className = this.imgClassValue;
        this.element.appendChild(image);
    }

    setRetryTimer(callback, interval) {
        return setTimeout(callback, interval);
    }

    clearRetryTimer(timeoutId) {
        clearTimeout(timeoutId);
    }
}
