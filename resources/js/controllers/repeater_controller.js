// @hotwire-package
import { Controller } from "@hotwired/stimulus";

const FIELD_SELECTOR = [
    "[autofocus]",
    "input:not([type='hidden']):not([disabled])",
    "select:not([disabled])",
    "textarea:not([disabled])",
    "[contenteditable='true']",
].join(", ");

export default class extends Controller {
    static targets = ["list", "item", "template", "empty", "add", "remove", "moveUp", "moveDown", "status"];

    static values = {
        min: { type: Number, default: 0 },
        max: { type: Number, default: 0 },
        placeholder: { type: String, default: "__INDEX__" },
        addedMessage: { type: String, default: "Item added." },
        removedMessage: { type: String, default: "Item removed." },
        movedMessage: { type: String, default: "Item moved to position :position of :total." },
    };

    connect() {
        this.lastIndex = Math.max(this.lastIndex ?? -1, this.itemTargets.length - 1);
        for (const item of this.itemTargets) this.track(item);
        this.renderedKeys = this.keys;
        this.ready = true;

        // The items the server rendered last are the saved ones, as a field's default value is. Only renders of this
        // list count: a Frame or Stream inside an item, or a morph that skipped this subtree, leave local changes as
        // they are.
        this.onMorph = (event) => {
            if (event.target === this.element) this.rebase();
        };
        this.onFrameRender = (event) => {
            if (event.target?.tagName === "TURBO-FRAME" && event.target.contains(this.element)) this.rebase();
        };
        this.onStream = (event) => {
            const targets = event.target?.targetElements ?? [];
            const whole = targets.some((target) => target.contains(this.element));
            if (!whole && !targets.some((target) => this.element.contains(target))) return;

            const before = this.keys;
            const render = event.detail.render;
            event.detail.render = async (stream) => {
                await render(stream);
                whole ? this.rebase() : this.merge(before);
            };
        };
        this.element.addEventListener("turbo:morph-element", this.onMorph);
        document.addEventListener("turbo:frame-render", this.onFrameRender);
        document.addEventListener("turbo:before-stream-render", this.onStream);

        this.sync();
    }

    disconnect() {
        this.ready = false;
        this.element.removeEventListener("turbo:morph-element", this.onMorph);
        document.removeEventListener("turbo:frame-render", this.onFrameRender);
        document.removeEventListener("turbo:before-stream-render", this.onStream);
    }

    itemTargetConnected(item) {
        this.track(item);
        if (this.ready) this.sync();
    }

    // Items can arrive from a morph, a stream or the app's own code, so every one moves the next index past its own.
    track(item) {
        this.lastIndex = Math.max(this.lastIndex ?? -1, indexOf(item));
    }

    rebase() {
        if (!this.ready || !this.element.isConnected) return;

        this.renderedKeys = this.keys;
        this.sync();
    }

    // A Stream into the list saves only the items it added or removed. Items it kept stay in their saved order, so a
    // local move or addition is still a change.
    merge(before) {
        if (!this.ready || !this.element.isConnected) return;

        const after = this.keys;
        const had = new Set(before);
        const has = new Set(after);
        const saved = new Set(this.renderedKeys);
        const kept = this.renderedKeys.filter((key) => had.has(key) && has.has(key));

        this.renderedKeys = after.flatMap((key) => {
            if (!had.has(key)) return [key];

            return saved.has(key) ? [kept.shift()] : [];
        });
        this.sync();
    }

    itemTargetDisconnected() {
        if (this.ready) this.sync();
    }

    add() {
        if (this.full || !this.hasTemplateTarget) return;

        const index = String(++this.lastIndex);
        const template = document.createElement("template");
        template.innerHTML = this.templateTarget.innerHTML.replaceAll(this.placeholderValue, index);

        const item = template.content.querySelector(`[data-${this.identifier}-target~="item"]`);
        if (!item) return;

        item.dataset.index = index;
        this.listContainer.append(template.content);
        this.sync();

        this.focus(item.querySelector(FIELD_SELECTOR) ?? this.firstControl(item));
        this.announce(this.addedMessageValue, item);
        this.changed("added", item);
    }

    remove(event) {
        const item = this.itemFor(event);
        if (!item || this.itemTargets.length <= this.minValue) return;

        const items = this.itemTargets;
        const position = items.indexOf(item);
        const neighbor = items[position + 1] ?? items[position - 1];
        const control = this.controlName(event.currentTarget);

        item.remove();
        this.sync();

        this.focus(
            usable(neighbor && this.control(neighbor, control)) ??
                usable(this.addTargets[0]) ??
                (neighbor && (neighbor.querySelector(FIELD_SELECTOR) ?? this.firstControl(neighbor))) ??
                this.focusableList(),
        );
        this.announce(this.removedMessageValue, item);
        this.changed("removed", item);
    }

    moveUp(event) {
        this.move(event, -1);
    }

    moveDown(event) {
        this.move(event, 1);
    }

    move(event, offset) {
        const item = this.itemFor(event);
        if (!item) return;

        const items = this.itemTargets;
        const sibling = items[items.indexOf(item) + offset];
        if (!sibling) return;

        const control = this.controlName(event.currentTarget);
        const parent = item.parentNode;
        const reference = offset < 0 ? sibling : sibling.nextSibling;

        // moveBefore keeps focus, iframes and playing media in the item where the browser supports it.
        if (typeof parent.moveBefore === "function" && parent === sibling.parentNode) {
            parent.moveBefore(item, reference);
        } else {
            parent.insertBefore(item, reference);
        }

        this.sync();
        this.focus(usable(this.control(item, control)) ?? usable(this.control(item, opposite(control))) ?? this.firstControl(item));
        this.announce(this.movedMessageValue, item);
        this.changed("moved", item);
    }

    sync() {
        const items = this.itemTargets;
        const count = items.length;

        for (const empty of this.emptyTargets) empty.hidden = count > 0;
        for (const button of this.addTargets) button.disabled = this.full;

        items.forEach((item, position) => {
            for (const button of this.controls(item, "remove")) button.disabled = count <= this.minValue;
            for (const button of this.controls(item, "moveUp")) button.disabled = position === 0;
            for (const button of this.controls(item, "moveDown")) button.disabled = position === count - 1;
        });

        this.element.toggleAttribute("data-unsaved-change", this.keys.join(",") !== this.renderedKeys.join(","));
    }

    get full() {
        return this.maxValue > 0 && this.itemTargets.length >= this.maxValue;
    }

    get keys() {
        return this.itemTargets.map((item, position) => item.dataset.index ?? `#${position}`);
    }

    get listContainer() {
        return this.hasListTarget ? this.listTarget : this.element;
    }

    itemFor(event) {
        return this.itemTargets.find((item) => item.contains(event.currentTarget));
    }

    controlName(element) {
        return ["remove", "moveUp", "moveDown"].find((name) => this[`${name}Targets`].includes(element)) ?? null;
    }

    controls(item, name) {
        return this[`${name}Targets`].filter((button) => item.contains(button));
    }

    control(item, name) {
        return name ? this.controls(item, name)[0] : undefined;
    }

    firstControl(item) {
        return ["moveUp", "moveDown", "remove"].map((name) => usable(this.control(item, name))).find(Boolean) ?? null;
    }

    focusableList() {
        const list = this.listContainer;
        if (!list.hasAttribute("tabindex")) list.setAttribute("tabindex", "-1");

        return list;
    }

    focus(element) {
        element?.focus();
    }

    announce(template, item) {
        if (!this.hasStatusTarget || !template) return;

        const items = this.itemTargets;
        const message = template
            .replaceAll(":position", String(items.indexOf(item) + 1))
            .replaceAll(":total", String(items.length));

        // Clearing first makes a repeated message, such as two moves in a row, announce again.
        this.statusTarget.textContent = "";
        requestAnimationFrame(() => {
            this.statusTarget.textContent = message;
        });
    }

    changed(action, item) {
        this.dispatch(action, { detail: { item, index: item.dataset.index ?? null } });
        this.element.dispatchEvent(new Event("change", { bubbles: true }));
    }
}

function indexOf(item) {
    const index = Number.parseInt(item.dataset.index ?? "", 10);

    return Number.isNaN(index) ? -1 : index;
}

function usable(button) {
    return button && !button.disabled ? button : null;
}

function opposite(name) {
    return { moveUp: "moveDown", moveDown: "moveUp" }[name] ?? null;
}
