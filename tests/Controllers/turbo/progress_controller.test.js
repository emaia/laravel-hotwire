import { afterEach, beforeEach, expect, mock, test } from "bun:test";

const progressBar = { show: mock(() => {}), hide: mock(() => {}) };
const turboSession = { adapter: { progressBar } };

mock.module("@hotwired/turbo", () => ({ session: turboSession }));

const { dispatchEvent, mountController } = await import("../../../resources/js/helpers/test_stimulus.js");
const { default: ProgressController } = await import(
    "../../../resources/js/controllers/turbo/progress_controller.js"
);

let mounted;

beforeEach(() => {
    progressBar.show.mockClear();
    progressBar.hide.mockClear();
});

afterEach(async () => {
    await mounted?.cleanup();
    mounted = null;
});

test.serial("shows progress bar on turbo:before-fetch-request", async () => {
    await mount();

    dispatchFetchRequest({ Accept: "text/html, application/xhtml+xml" });

    expect(progressBar.show).toHaveBeenCalledTimes(1);
});

test.serial("shows progress bar when the event carries no fetch options", async () => {
    await mount();

    dispatchEvent(document, "turbo:before-fetch-request");

    expect(progressBar.show).toHaveBeenCalledTimes(1);
});

test.serial("ignores requests Turbo marks as prefetch", async () => {
    await mount();

    dispatchFetchRequest({ "X-Sec-Purpose": "prefetch" });

    expect(progressBar.show).not.toHaveBeenCalled();
    expect(progressBar.hide).not.toHaveBeenCalled();
});

test.serial("recognizes the prefetch purpose regardless of header case, parameters or Headers object", async () => {
    await mount();

    dispatchFetchRequest({ "x-sec-purpose": "Prefetch" });
    dispatchFetchRequest({ "X-Sec-Purpose": "prefetch;prerender" });
    dispatchFetchRequest(new Headers({ "X-Sec-Purpose": "prefetch" }));

    expect(progressBar.show).not.toHaveBeenCalled();
});

test.serial("shows progress bar for requests with another purpose", async () => {
    await mount();

    dispatchFetchRequest({ "X-Sec-Purpose": "prerender" });

    expect(progressBar.show).toHaveBeenCalledTimes(1);
});

test.serial("hides progress bar on turbo:frame-render", async () => {
    await mount();

    dispatchEvent(document, "turbo:frame-render");

    expect(progressBar.hide).toHaveBeenCalledTimes(1);
});

test.serial("hides progress bar on turbo:before-stream-render", async () => {
    await mount();

    dispatchEvent(document, "turbo:before-stream-render");

    expect(progressBar.hide).toHaveBeenCalledTimes(1);
});

test.serial("disconnect detaches all three turbo listeners", async () => {
    await mount();

    mounted.controller.disconnect();

    dispatchFetchRequest({});
    dispatchEvent(document, "turbo:frame-render");
    dispatchEvent(document, "turbo:before-stream-render");

    expect(progressBar.show).not.toHaveBeenCalled();
    expect(progressBar.hide).not.toHaveBeenCalled();
});

test.serial("reconnect listens once per event", async () => {
    await mount();

    mounted.controller.disconnect();
    mounted.controller.connect();

    dispatchFetchRequest({});
    dispatchEvent(document, "turbo:frame-render");

    expect(progressBar.show).toHaveBeenCalledTimes(1);
    expect(progressBar.hide).toHaveBeenCalledTimes(1);
});

test.serial("no-op when Turbo.session.adapter has no progressBar", async () => {
    const original = turboSession.adapter.progressBar;
    turboSession.adapter.progressBar = undefined;

    try {
        await mount();

        expect(() => {
            dispatchFetchRequest({});
            dispatchEvent(document, "turbo:frame-render");
        }).not.toThrow();
    } finally {
        turboSession.adapter.progressBar = original;
    }
});

async function mount() {
    mounted = await mountController(
        "turbo--progress",
        ProgressController,
        `<div data-controller="turbo--progress"></div>`,
    );
}

function dispatchFetchRequest(headers) {
    document.dispatchEvent(
        new CustomEvent("turbo:before-fetch-request", {
            bubbles: true,
            cancelable: true,
            detail: { fetchOptions: { method: "GET", headers } },
        }),
    );
}
