// @hotwire-package
import { Controller } from "@hotwired/stimulus";

const ANNOUNCE_DELAY = 100;

export default class extends Controller {
    static targets = ["button", "source", "feedback", "status", "success"];
    static values = {
        text: String,
        from: String,
        successContent: String,
        successMessage: String,
        shareTitle: String,
        shareText: String,
        successDuration: {
            type: Number,
            default: 2000,
        },
    };

    initialize() {
        this.generation = 0;
        this.reset = this.reset.bind(this);
    }

    connect() {
        this.element.ownerDocument.addEventListener("turbo:before-cache", this.reset);
    }

    disconnect() {
        this.element.ownerDocument.removeEventListener("turbo:before-cache", this.reset);
        this.reset();
    }

    sourceTargetDisconnected() {
        this.reset();
    }

    buttonTargetDisconnected(button) {
        if (this.feedback && button.contains(this.feedback.element)) this.restoreFeedback();
    }

    feedbackTargetDisconnected(element) {
        if (this.feedback?.element === element) this.restoreFeedback();
    }

    statusTargetDisconnected(element) {
        if (this.announcement?.element === element) this.clearAnnouncement();
    }

    async copy(event) {
        event.preventDefault();
        const source = this.currentSource();
        if (!source) return;

        const trigger = event.currentTarget instanceof Element ? event.currentTarget : this.element;
        const generation = this.generation;

        try {
            await navigator.clipboard.writeText(source.text);
        } catch {
            return;
        }

        const current = this.currentSource();
        if (generation !== this.generation || !trigger.isConnected || !this.element.contains(trigger) ||
            current?.element !== source.element || current.text !== source.text) return;

        this.copied(trigger);
        this.announce();
        this.dispatch("copied", { target: trigger, cancelable: false });
    }

    // Open the device's share sheet for the link, or copy the link where there is none.
    async share(event) {
        event.preventDefault();
        const trigger = event.currentTarget instanceof Element ? event.currentTarget : this.element;
        const generation = this.generation;
        const url = this.shareUrl();
        const data = { url };
        if (this.shareTitleValue) data.title = this.shareTitleValue;
        if (this.shareTextValue) data.text = this.shareTextValue;

        if (typeof navigator.share === "function") {
            try {
                if (navigator.canShare?.(data) ?? true) {
                    await navigator.share(data);
                    this.dispatch("shared", { target: trigger, cancelable: false });

                    return;
                }
            } catch (error) {
                // Closing the share sheet without choosing a target is not an error; any other failure copies instead.
                if (error?.name === "AbortError") return;
            }
        }

        try {
            await navigator.clipboard.writeText(url);
        } catch {
            return;
        }
        if (generation !== this.generation || !trigger.isConnected || !this.element.contains(trigger)) return;

        this.copied(trigger);
        this.announce();
        this.dispatch("copied", { target: trigger, cancelable: false });
    }

    // A relative link is resolved against the page, so the copied text works wherever it is pasted.
    shareUrl() {
        const page = this.element.ownerDocument.location.href;

        try {
            return new URL(this.textValue || page, page).href;
        } catch {
            return this.textValue || page;
        }
    }

    currentSource() {
        if (this.hasSourceTarget) {
            const element = this.sourceTarget;

            return { element, text: element.innerHTML || element.value };
        }
        if (this.hasTextValue) return { element: null, text: this.textValue };
        if (!this.fromValue) return null;

        let element;
        try {
            // Repeated fields can share a name or change ids when a form is rendered again.
            const root = this.element.closest('[data-slot="input-wrapper"][data-copyable]') ?? this.element.ownerDocument;
            element = root.querySelector(this.fromValue);
        } catch {
            return null;
        }
        if (!element) return null;

        // innerText follows the rendered text: line breaks of a <pre> stay, source formatting does not.
        const text = element.matches("input, textarea, select") ? element.value : (element.innerText ?? element.textContent);

        return { element, text };
    }

    copied(trigger = this.element) {
        if (!this.hasSuccessTarget && !this.hasSuccessContentValue) return;

        const button = this.buttonTargets.find((candidate) => candidate.contains(trigger)) ?? this.buttonTargets[0];
        const element = this.feedbackTargets.find((candidate) => (button ?? trigger).contains(candidate)) ?? button;
        if (!element) return;

        if (this.feedback?.element !== element) this.restoreFeedback();

        const current = element.innerHTML;
        const original = this.feedback?.rendered === current ? this.feedback.original : current;
        element.innerHTML = this.hasSuccessTarget ? this.successTarget.innerHTML : this.successContentValue;

        const feedback = { element, original, rendered: element.innerHTML };
        if (this.feedback) this.clearFeedbackTimer(this.feedback.timer);
        this.feedback = feedback;
        feedback.timer = this.setFeedbackTimer(() => {
            if (this.feedback === feedback) this.restoreFeedback();
        }, this.successDurationValue);
    }

    announce() {
        if (!this.hasStatusTarget || !this.successMessageValue) return;

        this.clearAnnouncement();
        const announcement = { element: this.statusTarget };
        this.announcement = announcement;
        // Empty the region first so screen readers announce a repeated message again.
        announcement.timer = this.setFeedbackTimer(() => {
            announcement.element.textContent = this.successMessageValue;
            announcement.timer = this.setFeedbackTimer(() => this.clearAnnouncement(), this.successDurationValue);
        }, ANNOUNCE_DELAY);
    }

    clearAnnouncement() {
        const announcement = this.announcement;
        if (!announcement) return;

        this.announcement = null;
        this.clearFeedbackTimer(announcement.timer);
        announcement.element.textContent = "";
    }

    reset() {
        this.generation++;
        this.restoreFeedback();
        this.clearAnnouncement();
    }

    restoreFeedback() {
        const feedback = this.feedback;
        if (!feedback) return;

        this.feedback = null;
        this.clearFeedbackTimer(feedback.timer);
        // A Turbo morph may already have installed new content in the same element.
        if (feedback.element.innerHTML === feedback.rendered) feedback.element.innerHTML = feedback.original;
    }

    setFeedbackTimer(callback, duration) {
        return setTimeout(callback, duration);
    }

    clearFeedbackTimer(timeoutId) {
        clearTimeout(timeoutId);
    }
}
