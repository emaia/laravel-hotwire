// @hotwire-package
import { Controller } from "@hotwired/stimulus";
import { rememberSnapshotState } from "./_snapshot.js";
import { writeState } from "./_state.js";

const MAX_RETRY_INTERVAL = 30_000;

const PART_SELECTOR = ':scope > :is([data-slot="lazy-image-image"], [data-slot="lazy-image-loading"], [data-slot="lazy-image-unavailable"])';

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
            this.element.addEventListener("turbo:morph-element", this.reconcileAfterMorph);
            this.element.ownerDocument.addEventListener("visibilitychange", this.followPageVisibility);
        }
        this.syncSource();
    }

    disconnect() {
        this.connected = false;
        this.stop();
        this.element.removeEventListener("turbo:before-morph-attribute", this.keepRuntimeAttribute);
        this.element.removeEventListener("turbo:morph-element", this.reconcileAfterMorph);
        this.element.ownerDocument.removeEventListener("visibilitychange", this.followPageVisibility);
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

    // Keep the live state through morphs; a new URL or an unavailable result starts a new run.
    keepRuntimeAttribute = (event) => {
        const { attributeName } = event.detail;
        if (
            (event.target === this.element && ["data-state", "data-lazy-image-active"].includes(attributeName)) ||
            (event.target === (this.run?.image ?? this.result?.image) && attributeName === "src")
        ) event.preventDefault();
    };

    reconcileAfterMorph = (event) => {
        if (event.target !== this.element) return;
        if (this.element.dataset.state === "unavailable") {
            this.result = null;
            this.syncSource();
        } else if (event.detail?.newElement?.dataset.state === "ready") {
            this.checkNow(this.run);
        }
    };

    checkNow(run) {
        if (!run?.started || !this.isCurrent(run)) return;
        if (run.probe) {
            run.serverReady = true;
        } else if (!run.paused) {
            if (run.retry !== undefined) this.clearRetryTimer(run.retry);
            run.retry = undefined;
            this.poll();
        }
    }

    followPageVisibility = () => {
        const run = this.run;
        if (!run?.started || !this.isCurrent(run)) return;
        this.element.ownerDocument.hidden ? this.pause(run) : this.resume(run);
    };

    syncSource() {
        const url = this.urlValue;
        const image = this.hasImageTarget ? this.imageTarget : null;
        if (this.run?.url === url && this.run.image === image) return;
        if (this.managed && this.result?.url === url && this.result.image === image) return;
        if (this.managed && image?.getAttribute("src") === url && this.element.dataset.state === "ready") {
            this.stop();
            this.result = { url, image };
            return;
        }

        this.stop();
        this.result = null;
        if (this.managed && !image) return;

        const run = { url, image, attempts: 0, deadline: Infinity };
        this.run = run;
        if (this.managed) {
            this.writeState("loading");
            image.removeAttribute("src");
            if (this.hasAnnouncementTarget) this.announcementTarget.textContent = "";
            if (!this.isImageURL(url)) return this.unavailable(run, "invalid-source");
            this.element.setAttribute("data-lazy-image-active", "");
            return this.startWhenVisible(run);
        }
        this.begin(run);
    }

    startWhenVisible(run) {
        if (typeof IntersectionObserver !== "function") return this.begin(run);
        run.observer = new IntersectionObserver((entries) => {
            if (!entries.some((entry) => entry.isIntersecting) || !this.isCurrent(run)) return;
            run.observer.disconnect();
            run.observer = undefined;
            this.begin(run);
        }, { rootMargin: "200px" });
        run.observer.observe(this.element);
    }

    begin(run) {
        run.started = true;
        run.paused = true;
        run.remaining = this.hasTimeoutValue ? this.timeoutValue : Infinity;
        if (!(this.managed && this.element.ownerDocument.hidden)) this.resume(run);
    }

    resume(run) {
        if (!run.paused) return;
        run.paused = false;
        if (run.remaining !== Infinity) {
            run.deadline = performance.now() + run.remaining;
            run.timeout = setTimeout(() => this.unavailable(run, "timeout"), run.remaining);
        }
        if (!run.probe) this.poll();
    }

    pause(run) {
        if (run.paused) return;
        run.paused = true;
        if (run.retry !== undefined) this.clearRetryTimer(run.retry);
        run.retry = undefined;
        clearTimeout(run.timeout);
        run.remaining = Math.max(0, run.deadline - performance.now());
        run.deadline = Infinity;
    }

    poll() {
        const run = this.run;
        if (!this.isCurrent(run)) return;
        if (performance.now() >= run.deadline) return this.unavailable(run, "timeout");
        run.attempts++;
        run.serverReady = false;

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
        this.writeState("ready");
        this.dispatch("ready", { detail: { src: run.url, image: probe } });
    }

    failed(run, probe) {
        if (!this.isCurrent(run) || run.probe !== probe) return;
        this.releaseProbe(run);
        if (run.serverReady) {
            if (!run.paused) this.poll();
            return;
        }
        if (performance.now() >= run.deadline) return this.unavailable(run, "timeout");
        if (!(run.attempts < this.maxAttemptsValue)) return this.unavailable(run, "attempts-exhausted");
        if (run.paused) return;

        run.retry = this.setRetryTimer(() => {
            run.retry = undefined;
            if (this.isCurrent(run)) this.poll();
        }, this.retryDelay(run));
    }

    retryDelay(run) {
        if (!this.managed) return this.intervalValue;
        return Math.min(this.intervalValue * 2 ** (run.attempts - 1), Math.max(this.intervalValue, MAX_RETRY_INTERVAL));
    }

    unavailable(run, reason) {
        if (!this.isCurrent(run)) return;
        this.stop();
        if (!this.managed) return;

        this.result = { url: run.url, image: run.image };
        this.writeState("unavailable");
        if (this.hasAnnouncementTarget) this.announcementTarget.textContent = this.announcementTarget.dataset.message;
        this.dispatch("unavailable", { detail: { src: run.url, reason } });
    }

    writeState(state) {
        writeState(this.element, state, [...this.element.querySelectorAll(PART_SELECTOR)]);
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
        run.observer?.disconnect();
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
