import { afterEach, beforeEach, expect, test } from "bun:test";

import { mountController, wait } from "../../resources/js/helpers/test_stimulus.js";
import LazyImageController from "../../resources/js/controllers/lazy_image_controller.js";

let mounted;
let probes;
let originalImage;

beforeEach(() => {
    probes = [];
});

afterEach(async () => {
    await mounted?.cleanup();
    mounted = null;
    if (originalImage) {
        globalThis.Image = originalImage;
        originalImage = null;
    }
});

function stubImage({ outcome = "success" } = {}) {
    originalImage = globalThis.Image;
    globalThis.Image = class {
        constructor() {
            probes.push(this);
        }
        set src(value) {
            this._src = value;
            const result = typeof outcome === "function" ? outcome(probes.length) : outcome;
            queueMicrotask(() => {
                if (result === "success") this.onload?.();
                if (result === "error") this.onerror?.();
            });
        }
        get src() { return this._src; }
        removeAttribute() { this._src = ""; }
    };
}

// --- successful probe ---

test.serial("renders an <img> with src/alt and replaces innerHTML on first success", async () => {
    stubImage({ outcome: "success" });

    await mount({ url: "/photo.png", alt: "Hero" });
    await wait(0);

    const img = mounted.root.querySelector("img");
    expect(img).not.toBeNull();
    expect(img.getAttribute("src")).toBe("/photo.png");
    expect(img.alt).toBe("Hero");
});

test.serial("applies width, height and imgClass when set", async () => {
    stubImage();

    await mount({ url: "/photo.png", width: 320, height: 200, imgClass: "rounded shadow" });
    await wait(0);

    const img = mounted.root.querySelector("img");
    expect(img.width).toBe(320);
    expect(img.height).toBe(200);
    expect(img.className).toBe("rounded shadow");
});

test.serial("renders <source> entries from sources value before the <img>", async () => {
    stubImage();

    await mount({
        url: "/photo.png",
        sources: JSON.stringify([
            { media: "(max-width: 600px)", srcset: "/small.png" },
            { media: "(min-width: 601px)", srcset: "/large.png" },
        ]),
    });
    await wait(0);

    const sources = mounted.root.querySelectorAll("source");
    expect(sources.length).toBe(2);
    expect(sources[0].media).toBe("(max-width: 600px)");
    expect(sources[0].srcset).toBe("/small.png");
    expect(sources[1].srcset).toBe("/large.png");
});

// --- retries ---

test.serial("retries up to maxAttempts on probe error", async () => {
    stubImage({ outcome: "error" });

    const scheduler = fakeRetryScheduler();
    await mount({ url: "/missing.png", maxAttempts: 3, scheduler });
    await wait(0);
    scheduler.runNext();
    await wait(0);
    scheduler.runNext();
    await wait(0);

    // First probe + 2 retries = 3 attempts total.
    expect(probes.length).toBe(3);
    expect(scheduler.pending()).toHaveLength(0);
    expect(mounted.root.querySelector("img")).toBeNull();
});

test.serial("stops retrying after a success", async () => {
    stubImage({ outcome: (attempt) => attempt < 3 ? "error" : "success" });

    const scheduler = fakeRetryScheduler();
    await mount({ url: "/photo.png", maxAttempts: 10, scheduler });
    await wait(0);
    scheduler.runNext();
    await wait(0);
    scheduler.runNext();
    await wait(0);

    expect(probes.length).toBe(3);
    expect(scheduler.pending()).toHaveLength(0);
    expect(mounted.root.querySelector("img")).not.toBeNull();
});

// --- disconnect ---

test.serial("disconnect cancels a pending retry timer", async () => {
    stubImage({ outcome: "error" });

    const scheduler = fakeRetryScheduler();
    await mount({ url: "/missing.png", interval: 30, maxAttempts: 10, scheduler });
    await wait(0);

    const probesBefore = probes.length;
    const pendingTimer = scheduler.pending()[0];
    mounted.controller.disconnect();

    expect(probes.length).toBe(probesBefore);
    expect(pendingTimer.cancelled).toBe(true);
    expect(scheduler.pending()).toHaveLength(0);
});

test.serial("a disconnected probe cannot render or schedule another request", async () => {
    stubImage({ outcome: "pending" });
    const scheduler = fakeRetryScheduler();
    await mount({ url: "/pending.png", scheduler });
    const { onload, onerror } = probes[0];

    mounted.controller.disconnect();
    onload();
    onerror();

    expect(mounted.root.querySelectorAll("img")).toHaveLength(0);
    expect(scheduler.pending()).toHaveLength(0);
});

test.serial("a total timeout ends a stalled standalone request and keeps the placeholder", async () => {
    stubImage({ outcome: "pending" });
    const scheduler = fakeRetryScheduler();
    await mount({ url: "/stalled.png", timeout: 20, content: "<span>Waiting</span>", scheduler });
    const [probe] = probes;

    await wait(40);

    expect(probe.src).toBe("");
    expect(probe.onload).toBeNull();
    expect(probes).toHaveLength(1);
    expect(scheduler.pending()).toHaveLength(0);
    expect(mounted.root.querySelector("span")?.textContent).toBe("Waiting");
    expect(mounted.root.querySelector("img")).toBeNull();
});

test.serial("a new url cancels the previous standalone run and renders the new image", async () => {
    stubImage({ outcome: (attempt) => attempt === 1 ? "pending" : "success" });
    await mount({ url: "/old.png" });
    const [previous] = probes;

    mounted.controller.urlValue = "/new.png";
    // happy-dom delivers the value change unreliably, so call the callback directly.
    mounted.controller.urlValueChanged();
    await wait(0);

    expect(previous.src).toBe("");
    expect(previous.onload).toBeNull();
    expect(probes).toHaveLength(2);
    expect(probes[1].src).toBe("/new.png");
    expect(mounted.root.querySelectorAll("img")).toHaveLength(1);
    expect(mounted.root.querySelector("img").getAttribute("src")).toBe("/new.png");
});

async function mount({
    url, alt = "", interval = 1, maxAttempts = 20, width = 0, height = 0, imgClass = "", sources = "[]",
    timeout = null, content = "", scheduler = fakeRetryScheduler(),
} = {}) {
    class TestController extends LazyImageController {
        setRetryTimer(callback, interval) {
            return scheduler.schedule(callback, interval);
        }

        clearRetryTimer(timer) {
            scheduler.cancel(timer);
        }
    }

    const attrs = [
        `data-lazy-image-url-value="${url}"`,
        `data-lazy-image-alt-value="${alt}"`,
        `data-lazy-image-interval-value="${interval}"`,
        `data-lazy-image-max-attempts-value="${maxAttempts}"`,
        `data-lazy-image-width-value="${width}"`,
        `data-lazy-image-height-value="${height}"`,
        `data-lazy-image-img-class-value="${imgClass}"`,
        `data-lazy-image-sources-value='${sources}'`,
        timeout === null ? "" : `data-lazy-image-timeout-value="${timeout}"`,
    ].join(" ");
    mounted = await mountController(
        "lazy-image",
        TestController,
        `<picture data-controller="lazy-image" ${attrs}>${content}</picture>`,
    );
}

function fakeRetryScheduler() {
    const timers = [];

    return {
        schedule(callback, interval) {
            const timer = { callback, interval, cancelled: false };
            timers.push(timer);
            return timer;
        },
        cancel(timer) {
            if (timer) timer.cancelled = true;
        },
        pending() {
            return timers.filter((timer) => !timer.cancelled);
        },
        runNext() {
            const timer = this.pending()[0];

            if (!timer) {
                throw new Error("Expected a pending lazy-image retry timer.");
            }

            timer.cancelled = true;
            timer.callback();
        },
    };
}
