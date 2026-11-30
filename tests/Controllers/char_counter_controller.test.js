import { afterEach, beforeEach, expect, mock, test } from "bun:test";

import { Controller } from "@hotwired/stimulus";
import {
    dispatchEvent,
    mountController,
    mountMultipleControllers,
    wait,
} from "../../resources/js/helpers/test_stimulus.js";
import CharCounterController from "../../resources/js/controllers/char_counter_controller.js";

let mounted;
let originalConsoleWarn;

beforeEach(() => {
    originalConsoleWarn = console.warn;
    console.warn = mock(() => {});
});

afterEach(async () => {
    console.warn = originalConsoleWarn;
    await mounted?.cleanup();
    mounted = null;
});

test.serial("initializes counter from pre-filled textarea value on connect", async () => {
    await mountWrapper(`
        <textarea data-char-counter-target="input" maxlength="500">hello world</textarea>
        <span data-char-counter-target="counter">0</span>
    `);

    const counter = document.querySelector('[data-char-counter-target="counter"]');
    expect(counter.innerHTML).toBe("11");
    expect(console.warn).not.toHaveBeenCalled();
});

test.serial("updates counter as the user types", async () => {
    await mountWrapper(`
        <textarea data-char-counter-target="input" maxlength="500"></textarea>
        <span data-char-counter-target="counter">0</span>
    `);

    const textarea = document.querySelector("textarea");
    textarea.value = "abc";
    dispatchEvent(textarea, "input");
    await wait(0);

    const counter = document.querySelector('[data-char-counter-target="counter"]');
    expect(counter.innerHTML).toBe("3");
});

test.serial("warns without throwing when the counter target is initially absent", async () => {
    await mountWrapper('<textarea data-char-counter-target="input" maxlength="500"></textarea>');

    expect(console.warn).toHaveBeenCalledTimes(1);
    expect(console.warn.mock.calls[0][0]).toContain('data-char-counter-target="counter"');
    expect(console.warn.mock.calls[0][1]).toBe(mounted.root);

    const textarea = document.querySelector("textarea");
    textarea.value = "abc";
    dispatchEvent(textarea, "input");
    document.dispatchEvent(new Event("turbo:render"));
    expect(mounted.controller.hasCounterTarget).toBe(false);
});

test.serial("connects without the input target and leaves the counter untouched", async () => {
    await mountWrapper('<span data-char-counter-target="counter">160</span>');

    expect(console.warn).toHaveBeenCalledTimes(1);
    expect(console.warn.mock.calls[0][0]).toContain('data-char-counter-target="input"');
    expect(console.warn.mock.calls[0][1]).toBe(mounted.root);

    document.dispatchEvent(new Event("turbo:render", { bubbles: true }));
    await wait(0);

    const counter = document.querySelector('[data-char-counter-target="counter"]');
    expect(counter.innerHTML).toBe("160");
});

test.serial("re-syncs counter after turbo:render (morph scenario)", async () => {
    await mountWrapper(`
        <textarea data-char-counter-target="input" maxlength="500">hello</textarea>
        <span data-char-counter-target="counter">0</span>
    `);

    const textarea = document.querySelector("textarea");
    const counter = document.querySelector('[data-char-counter-target="counter"]');

    expect(counter.innerHTML).toBe("5");

    // Simulate Turbo morph: server-rendered HTML lands on the page,
    // textarea content changes, counter innerHTML is reset to the server default.
    textarea.value = "this is morphed content";
    counter.innerHTML = "0";

    document.dispatchEvent(new Event("turbo:render", { bubbles: true }));
    await wait(0);

    expect(counter.innerHTML).toBe("23");
});

test.serial("countdown mode subtracts the value length from maxlength", async () => {
    await mountWrapper(
        `
        <textarea data-char-counter-target="input" maxlength="10">hello</textarea>
        <span data-char-counter-target="counter">0</span>
    `,
        { "data-char-counter-countdown-value": "true" },
    );

    const counter = document.querySelector('[data-char-counter-target="counter"]');
    expect(counter.innerHTML).toBe("5");
});

test.serial("countdown mode never displays a negative count", async () => {
    await mountWrapper(
        `
        <textarea data-char-counter-target="input" maxlength="3">hello</textarea>
        <span data-char-counter-target="counter">0</span>
    `,
        { "data-char-counter-countdown-value": "true" },
    );

    expect(mounted.controller.counterTarget.textContent).toBe("0");
});

test.serial("reports missing maxlength in countdown mode", async () => {
    const originalConsoleError = console.error;
    console.error = mock(() => {});

    try {
        await mountWrapper(
            `
            <textarea data-char-counter-target="input">hello</textarea>
            <span data-char-counter-target="counter">0</span>
        `,
            { "data-char-counter-countdown-value": "true" },
        );

        expect(console.error).toHaveBeenCalled();
        expect(console.error.mock.calls[0][0]).toContain("You need to add a maxlength attribute");
        expect(mounted.controller.counterTarget.textContent).toBe("0");
    } finally {
        console.error = originalConsoleError;
    }
});

test.serial("composes with another controller listening to the same input", async () => {
    class MirrorController extends Controller {
        reflect(event) {
            this.element.dataset.mirrored = event.target.value;
        }
    }

    mounted = await mountMultipleControllers(
        { "char-counter": CharCounterController, mirror: MirrorController },
        `<div data-controller="char-counter mirror" data-action="input->mirror#reflect">
            <input data-char-counter-target="input" value="hello">
            <span data-char-counter-target="counter">0</span>
        </div>`,
    );

    const input = mounted.root.querySelector("input");
    input.value = "shared";
    dispatchEvent(input, "input");

    expect(mounted.root.dataset.controller).toBe("char-counter mirror");
    expect(mounted.root.dataset.mirrored).toBe("shared");
    expect(mounted.controller.counterTarget.textContent).toBe("6");
});

async function mountWrapper(innerHTML, extraAttrs = {}) {
    const attrs = Object.entries(extraAttrs)
        .map(([k, v]) => `${k}="${v}"`)
        .join(" ");

    mounted = await mountController(
        "char-counter",
        CharCounterController,
        `<span data-controller="char-counter" ${attrs}>${innerHTML}</span>`,
    );
}
