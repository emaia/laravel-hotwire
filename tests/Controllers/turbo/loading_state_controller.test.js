import { afterEach, expect, test } from "bun:test";

import { mountController, wait } from "../../../resources/js/helpers/test_stimulus.js";
import LoadingStateController from "../../../resources/js/controllers/turbo/loading_state_controller.js";

let mounted;

afterEach(async () => {
    await mounted?.cleanup();
    mounted = null;
});

function fetchFor(target, headers) {
    target.dispatchEvent(new CustomEvent("turbo:before-fetch-request", {
        bubbles: true,
        detail: { fetchOptions: { headers } },
    }));
}

test.serial("marks the frame from its request until it renders", async () => {
    await mount();
    const frame = mounted.root;

    fetchFor(frame, { "Turbo-Frame": "results" });
    expect(frame.hasAttribute("data-loading")).toBe(true);

    frame.dispatchEvent(new CustomEvent("turbo:frame-render", { bubbles: true }));
    expect(frame.hasAttribute("data-loading")).toBe(false);
});

test.serial("marks requests a form sends to the frame and reads Headers objects", async () => {
    await mount();

    fetchFor(document.querySelector("form"), new Headers({ "Turbo-Frame": "results" }));

    expect(mounted.root.hasAttribute("data-loading")).toBe(true);
});

test.serial("ignores prefetches and requests for other frames", async () => {
    await mount();

    fetchFor(mounted.root, { "Turbo-Frame": "results", "X-Sec-Purpose": "prefetch" });
    fetchFor(document.getElementById("sidebar"), { "Turbo-Frame": "sidebar" });
    fetchFor(document.body, {});

    expect(mounted.root.hasAttribute("data-loading")).toBe(false);
});

test.serial("keeps the mark when a nested frame renders", async () => {
    await mount();
    fetchFor(mounted.root, { "Turbo-Frame": "results" });

    document.getElementById("nested").dispatchEvent(new CustomEvent("turbo:frame-render", { bubbles: true }));

    expect(mounted.root.hasAttribute("data-loading")).toBe(true);
});

test.serial("clears the mark when the frame is missing or the request fails", async () => {
    await mount();
    const frame = mounted.root;

    fetchFor(frame, { "Turbo-Frame": "results" });
    frame.dispatchEvent(new CustomEvent("turbo:frame-missing", { bubbles: true }));
    expect(frame.hasAttribute("data-loading")).toBe(false);

    fetchFor(frame, { "Turbo-Frame": "results" });
    document.dispatchEvent(new CustomEvent("turbo:fetch-request-error", {
        detail: { request: { fetchOptions: { headers: { "Turbo-Frame": "results" } } } },
    }));
    expect(frame.hasAttribute("data-loading")).toBe(false);
});

test.serial("clears the mark when a submission ends without HTML for the frame", async () => {
    await mount();
    const frame = mounted.root;
    const form = document.querySelector("form");
    const submitEnd = (fetchResponse) => form.dispatchEvent(new CustomEvent("turbo:submit-end", {
        bubbles: true,
        detail: {
            formSubmission: { fetchRequest: { fetchOptions: { headers: { "Turbo-Frame": "results" } } } },
            fetchResponse,
        },
    }));

    fetchFor(form, { "Turbo-Frame": "results" });
    submitEnd({ isHTML: true, responseHTML: Promise.resolve("<turbo-frame id=\"results\"></turbo-frame>") });
    await wait(0);
    expect(frame.hasAttribute("data-loading")).toBe(true);

    submitEnd({ isHTML: false });
    await wait(0);
    expect(frame.hasAttribute("data-loading")).toBe(false);

    fetchFor(form, { "Turbo-Frame": "results" });
    submitEnd({ isHTML: true, responseHTML: Promise.resolve("") });
    await wait(0);
    expect(frame.hasAttribute("data-loading")).toBe(false);

    fetchFor(form, { "Turbo-Frame": "results" });
    submitEnd(undefined);
    await wait(0);
    expect(frame.hasAttribute("data-loading")).toBe(false);
});

test.serial("clears the mark when the frame's response has no HTML to render", async () => {
    await mount();
    const frame = mounted.root;
    const respond = (target, fetchResponse) => target.dispatchEvent(new CustomEvent("turbo:before-fetch-response", {
        bubbles: true,
        detail: { fetchResponse },
    }));

    fetchFor(frame, { "Turbo-Frame": "results" });
    respond(frame, { isHTML: true, responseHTML: Promise.resolve("<turbo-frame id=\"results\"></turbo-frame>") });
    respond(document.getElementById("sidebar"), { isHTML: false });
    await wait(0);
    expect(frame.hasAttribute("data-loading")).toBe(true);

    respond(frame, { isHTML: false });
    await wait(0);
    expect(frame.hasAttribute("data-loading")).toBe(false);
});

test.serial("keeps the mark of a newer request while an older response is read", async () => {
    await mount();
    const frame = mounted.root;
    let finish;

    fetchFor(frame, { "Turbo-Frame": "results" });
    frame.dispatchEvent(new CustomEvent("turbo:before-fetch-response", {
        bubbles: true,
        detail: { fetchResponse: { isHTML: true, responseHTML: new Promise((resolve) => (finish = resolve)) } },
    }));
    fetchFor(frame, { "Turbo-Frame": "results" });
    finish("");
    await wait(0);

    expect(frame.hasAttribute("data-loading")).toBe(true);
});

test.serial("never leaves the mark in a cached snapshot", async () => {
    await mount();
    fetchFor(mounted.root, { "Turbo-Frame": "results" });

    document.dispatchEvent(new CustomEvent("turbo:before-cache"));

    expect(mounted.root.hasAttribute("data-loading")).toBe(false);
});

test.serial("disconnect clears the mark and detaches the listeners", async () => {
    await mount();
    fetchFor(mounted.root, { "Turbo-Frame": "results" });
    mounted.controller.disconnect();
    expect(mounted.root.hasAttribute("data-loading")).toBe(false);

    fetchFor(mounted.root, { "Turbo-Frame": "results" });

    expect(mounted.root.hasAttribute("data-loading")).toBe(false);
});

async function mount() {
    mounted = await mountController(
        "turbo--loading-state",
        LoadingStateController,
        `<turbo-frame id="results" data-controller="turbo--loading-state">
            <form action="/search"></form>
            <turbo-frame id="nested"></turbo-frame>
        </turbo-frame>
        <turbo-frame id="sidebar"></turbo-frame>`,
    );
}
