import { afterEach, expect, test } from "bun:test";

import { mountController } from "../../../resources/js/helpers/test_stimulus.js";
import KeepFocusController from "../../../resources/js/controllers/turbo/keep_focus_controller.js";

let mounted;

afterEach(async () => {
    await mounted?.cleanup();
    mounted = null;
});

const nextFrame = () => new Promise((resolve) => requestAnimationFrame(() => resolve()));

// Mimic Turbo: announce, swap the frame's children, then report the render.
async function render(html, frame = mounted.root) {
    frame.dispatchEvent(new CustomEvent("turbo:before-frame-render", { bubbles: true, detail: {} }));
    frame.innerHTML = html;
    for (const element of frame.querySelectorAll("input, button, a")) element.checkVisibility = () => true;
    frame.dispatchEvent(new CustomEvent("turbo:frame-render", { bubbles: true }));
    await nextFrame();
    await nextFrame();
}

test.serial("focuses the control with the same id after the render", async () => {
    await mount('<input id="search" name="q">');
    document.getElementById("search").focus();
    const restored = [];
    document.addEventListener("turbo--keep-focus:restore", (event) => restored.push(event.target.id));

    await render('<input id="search" name="q" value="house">');

    expect(document.activeElement).toBe(document.getElementById("search"));
    expect(document.activeElement.value).toBe("house");
    expect(restored).toEqual(["search"]);
});

test.serial("matches controls without an id by name, and by value for choices", async () => {
    await mount('<input type="radio" name="rooms" value="1"><input type="radio" name="rooms" value="2">');
    document.querySelector('[value="2"]').focus();

    await render('<input type="radio" name="rooms" value="1"><input type="radio" name="rooms" value="2" checked>');

    expect(document.activeElement).toBe(document.querySelector('[value="2"]'));
});

test.serial("leaves the focus alone when something else took it", async () => {
    await mount('<input id="search">');
    document.getElementById("search").focus();
    const outside = document.getElementById("outside");

    mounted.root.dispatchEvent(new CustomEvent("turbo:before-frame-render", { bubbles: true, detail: {} }));
    mounted.root.innerHTML = '<input id="search">';
    outside.focus();
    mounted.root.dispatchEvent(new CustomEvent("turbo:frame-render", { bubbles: true }));
    await nextFrame();
    await nextFrame();

    expect(document.activeElement).toBe(outside);
});

test.serial("does nothing when the control is gone or disabled", async () => {
    await mount('<input id="search">');
    document.getElementById("search").focus();

    await render('<input id="other">');
    expect(document.activeElement).toBe(document.body);

    document.getElementById("other").focus();
    await render('<input id="other" disabled>');
    expect(document.activeElement).toBe(document.body);
});

test.serial("leaves links out", async () => {
    await mount('<a id="next" href="/search?page=2">Next</a>');
    document.getElementById("next").focus();

    await render('<a id="next" href="/search?page=3">Next</a>');

    expect(document.activeElement).toBe(document.body);
});

test.serial("lets a listener take over the focus", async () => {
    await mount('<input id="search">');
    document.getElementById("search").focus();
    document.addEventListener("turbo--keep-focus:restore", (event) => event.preventDefault(), { once: true });

    await render('<input id="search">');

    expect(document.activeElement).toBe(document.body);
});

test.serial("waits for a container to reveal the control", async () => {
    await mount('<input id="kind">');
    document.getElementById("kind").focus();
    let visible = false;
    document.addEventListener("turbo--keep-focus:restore", (event) => {
        event.target.checkVisibility = () => visible;
        setTimeout(() => { visible = true; }, 30);
    }, { once: true });

    await render('<input id="kind">');
    expect(document.activeElement).toBe(document.body);

    await new Promise((resolve) => setTimeout(resolve, 80));
    expect(document.activeElement).toBe(document.getElementById("kind"));
});

test.serial("ignores renders of nested frames", async () => {
    await mount('<input id="search"><turbo-frame id="nested"><input id="inner"></turbo-frame>');
    document.getElementById("search").focus();
    const nested = document.getElementById("nested");

    nested.dispatchEvent(new CustomEvent("turbo:before-frame-render", { bubbles: true, detail: {} }));
    document.getElementById("search").blur();
    nested.dispatchEvent(new CustomEvent("turbo:frame-render", { bubbles: true }));
    await nextFrame();
    await nextFrame();

    expect(document.activeElement).toBe(document.body);
});

async function mount(content) {
    mounted = await mountController(
        "turbo--keep-focus",
        KeepFocusController,
        `<turbo-frame id="results" data-controller="turbo--keep-focus">${content}</turbo-frame><button id="outside">Outside</button>`,
    );
    for (const element of document.querySelectorAll("input, button")) element.checkVisibility = () => true;
}
