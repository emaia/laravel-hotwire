import { afterEach, beforeEach, expect, test } from "bun:test";

import { mountController } from "../../resources/js/helpers/test_stimulus.js";
import StartVisibleController from "../../resources/js/controllers/start_visible_controller.js";

let mounted;
let observers;

class FakeIntersectionObserver {
    constructor(callback, options) {
        this.callback = callback;
        this.options = options;
        this.disconnected = false;
        observers.push(this);
    }

    observe(element) {
        this.element = element;
    }

    disconnect() {
        this.disconnected = true;
    }

    enter() {
        this.callback([{ isIntersecting: true, target: this.element }]);
    }
}

beforeEach(() => {
    observers = [];
    globalThis.IntersectionObserver = FakeIntersectionObserver;
});

afterEach(async () => {
    await mounted?.cleanup();
    mounted = null;
});

async function mount(attributes = 'data-start-visible-controller-value="map"', controllers = "start-visible") {
    mounted = await mountController(
        "start-visible",
        StartVisibleController,
        `<div data-controller="${controllers}" ${attributes}></div>`,
    );

    return mounted.root;
}

const morphAttribute = (element, attributeName) => {
    const event = new CustomEvent("turbo:before-morph-attribute", { bubbles: true, cancelable: true, detail: { attributeName } });
    element.dispatchEvent(event);

    return event.defaultPrevented;
};

test.serial("adds the controller once the element nears the screen", async () => {
    const element = await mount();
    const started = [];
    element.addEventListener("start-visible:started", (event) => started.push(event.detail.controllers));

    expect(element.dataset.controller).toBe("start-visible");
    expect(observers.at(-1).options.rootMargin).toBe("300px");

    observers.at(-1).enter();

    expect(element.dataset.controller).toBe("start-visible map");
    expect(observers.at(-1).disconnected).toBe(true);
    expect(started).toEqual([["map"]]);
});

test.serial("keeps the app's controllers and accepts several identifiers and a margin", async () => {
    const element = await mount(
        'data-start-visible-controller-value="gallery lightbox" data-start-visible-margin-value="0px 0px 500px"',
        "start-visible analytics",
    );

    expect(observers.at(-1).options.rootMargin).toBe("0px 0px 500px");
    observers.at(-1).enter();

    expect(element.dataset.controller).toBe("start-visible analytics gallery lightbox");
});

test.serial("reports only the controllers it added", async () => {
    const element = await mount('data-start-visible-controller-value="gallery lightbox"', "start-visible gallery");
    const started = [];
    element.addEventListener("start-visible:started", (event) => started.push(event.detail.controllers));

    observers.at(-1).enter();

    expect(element.dataset.controller).toBe("start-visible gallery lightbox");
    expect(started).toEqual([["lightbox"]]);
});

test.serial("keeps the started controllers through a morph, and lets a morph through before", async () => {
    const element = await mount();

    expect(morphAttribute(element, "data-controller")).toBe(false);

    observers.at(-1).enter();

    expect(morphAttribute(element, "data-controller")).toBe(true);
    expect(morphAttribute(element, "data-map-zoom-value")).toBe(false);
});

test.serial("does not watch again when the controllers already started, as in a restored page", async () => {
    await mount('data-start-visible-controller-value="map"', "start-visible map");

    expect(observers).toHaveLength(0);
});

test.serial("starts at once without IntersectionObserver", async () => {
    globalThis.IntersectionObserver = undefined;
    mounted = await mountController(
        "start-visible",
        StartVisibleController,
        `<div data-controller="start-visible" data-start-visible-controller-value="chart"></div>`,
    );

    expect(mounted.root.dataset.controller).toBe("start-visible chart");
});
