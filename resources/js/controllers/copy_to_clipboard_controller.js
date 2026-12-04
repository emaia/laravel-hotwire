// @hotwire-package
import { Controller } from "@hotwired/stimulus";

export default class extends Controller {
    static targets = ["button", "source", "feedback"];
    static values = {
        successContent: String,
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

    async copy(event) {
        event.preventDefault();
        if (!this.hasSourceTarget) return;

        const trigger = event.currentTarget instanceof Element ? event.currentTarget : this.element;
        const source = this.sourceTarget;
        const text = source.innerHTML || source.value;
        const generation = this.generation;

        try {
            await navigator.clipboard.writeText(text);
        } catch {
            return;
        }

        if (generation !== this.generation || !trigger.isConnected || !this.element.contains(trigger) ||
            !this.hasSourceTarget || this.sourceTarget !== source || (source.innerHTML || source.value) !== text) return;

        this.copied(trigger);
        this.dispatch("copied", { target: trigger, cancelable: false });
    }

    copied(trigger = this.element) {
        if (!this.hasSuccessContentValue) return;

        const button = this.buttonTargets.find((candidate) => candidate.contains(trigger)) ?? this.buttonTargets[0];
        const element = this.feedbackTargets.find((candidate) => (button ?? trigger).contains(candidate)) ?? button;
        if (!element) return;

        if (this.feedback?.element !== element) this.restoreFeedback();

        const current = element.innerHTML;
        const original = this.feedback?.rendered === current ? this.feedback.original : current;
        element.innerHTML = this.successContentValue;

        const feedback = { element, original, rendered: element.innerHTML };
        if (this.feedback) this.clearFeedbackTimer(this.feedback.timer);
        this.feedback = feedback;
        feedback.timer = this.setFeedbackTimer(() => {
            if (this.feedback === feedback) this.restoreFeedback();
        }, this.successDurationValue);
    }

    reset() {
        this.generation++;
        this.restoreFeedback();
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
