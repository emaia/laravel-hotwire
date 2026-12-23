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

// --- Ids generated for the page and for the frame response ---

const form = (id, content, action = "/search") => `<form id="${id}" action="${action}">${content}</form>`;
const inPage = (content, action) => form("hw-form-page-1", content, action);
const inFrame = (content, action) => form("hw-form-frame-results-1", content, action);

test.serial("finds a field by name when its form got another id", async () => {
    await mount(inPage('<input id="hw-form-page-1-q" name="q">'));
    document.querySelector("[name=q]").focus();

    await render(inFrame('<input type="hidden" name="q"><input id="hw-form-frame-results-1-q" name="q">'));

    expect(document.activeElement.id).toBe("hw-form-frame-results-1-q");
});

test.serial.each(["checkbox", "radio"])("finds the same %s option when its form got another id", async (type) => {
    const option = (id, value) => `<input type="${type}" id="${id}" name="kind[]" value="${value}">`;
    await mount(inPage(option("hw-form-page-1-kind-a", "a") + option("hw-form-page-1-kind-2-b", "b")));
    document.querySelector('[value="b"]').focus();

    await render(inFrame(option("hw-form-frame-results-1-kind-c", "c") + option("hw-form-frame-results-1-kind-2-b", "b")));

    expect(document.activeElement.value).toBe("b");
});

test.serial("finds a control without a name by its id within the form", async () => {
    await mount(inPage('<button type="button" id="hw-form-page-1-city"></button>'));
    document.querySelector("button").focus();

    await render(inFrame('<button type="button" id="hw-form-frame-results-1-city"></button>'));

    expect(document.activeElement.id).toBe("hw-form-frame-results-1-city");
});

test.serial("keeps to the matching form when several share a field name", async () => {
    const field = (id) => `<input id="${id}-q" name="q">`;
    await mount(form("hw-form-page-1", field("hw-form-page-1"), "/other") + form("hw-form-page-2", field("hw-form-page-2")) + form("hw-form-page-3", field("hw-form-page-3")));
    document.getElementById("hw-form-page-3-q").focus();

    // The unrelated form is gone, so the position among all forms would be off by one.
    await render(form("hw-form-frame-results-1", field("hw-form-frame-results-1")) + form("hw-form-frame-results-2", field("hw-form-frame-results-2"), "/search?page=2"));

    expect(document.activeElement.id).toBe("hw-form-frame-results-2-q");
});

test.serial("keeps the position among fields with the same name in one form", async () => {
    await mount(inPage('<input id="hw-form-page-1-tag" name="tag[]"><input id="hw-form-page-1-tag-2" name="tag[]">'));
    document.getElementById("hw-form-page-1-tag-2").focus();

    await render(inFrame('<input id="hw-form-frame-results-1-tag" name="tag[]"><input id="hw-form-frame-results-1-tag-2" name="tag[]">'));

    expect(document.activeElement.id).toBe("hw-form-frame-results-1-tag-2");
});

test.serial("does not move to a field of another form or record", async () => {
    await mount(inPage('<input id="hw-form-page-1-q" name="q">', "/items/1"));
    document.querySelector("[name=q]").focus();
    await render(inFrame('<input id="hw-form-frame-results-1-q" name="q">', "/items/2"));
    expect(document.activeElement).toBe(document.body);

    // An id that does not come from the form was chosen by the app: without it, the control is gone.
    await render(inFrame('<input id="quantity-1" name="quantity">'));
    document.getElementById("quantity-1").focus();
    await render(inFrame('<input id="quantity-2" name="quantity">'));
    expect(document.activeElement).toBe(document.body);
});

test.serial("treats a missing id as a missing field when the app named the form", async () => {
    await mount(form("filters", '<input id="filters-quantity-1" name="quantity"><input id="filters-quantity-2" name="quantity">'));
    document.getElementById("filters-quantity-1").focus();

    await render(form("filters", '<input id="filters-quantity-2" name="quantity">'));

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
