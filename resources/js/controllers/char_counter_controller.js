// @hotwire-package
import { Controller } from "@hotwired/stimulus";

export default class extends Controller {
    static targets = ["input", "counter"];
    static values = { countdown: Boolean };

    initialize() {
        this.update = this.update.bind(this);
    }

    connect() {
        if (!this.hasInputTarget) {
            console.warn(
                '[char-counter] Missing data-char-counter-target="input"; the counter will start updating once the target is available.',
                this.element,
            );
        }

        if (!this.hasCounterTarget) {
            console.warn(
                '[char-counter] Missing data-char-counter-target="counter"; counter output will remain static until the target is available.',
                this.element,
            );
        }

        document.addEventListener("turbo:render", this.update);
    }

    disconnect() {
        document.removeEventListener("turbo:render", this.update);
    }

    inputTargetConnected(input) {
        input.addEventListener("input", this.update);
        this.update();
    }

    inputTargetDisconnected(input) {
        input.removeEventListener("input", this.update);
    }

    counterTargetConnected() {
        this.update();
    }

    update(event) {
        if (!this.element.isConnected || !this.hasInputTarget || !this.hasCounterTarget) return;
        if (event?.type === "input" && event.currentTarget !== this.inputTarget) return;

        this.counterTarget.innerHTML = this.count.toLocaleString();
    }

    get count() {
        let value = this.inputTarget.value.length;

        if (this.hasCountdownValue) {
            if (this.maxLength < 0) {
                console.error(
                    `[stimulus-character-counter] You need to add a maxlength attribute on the input to use countdown mode. The current value is: ${this.maxLength}.`,
                );
            }

            value = Math.max(this.maxLength - value, 0);
        }

        return value;
    }

    get maxLength() {
        return this.inputTarget.maxLength;
    }
}
