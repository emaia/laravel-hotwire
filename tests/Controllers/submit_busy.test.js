import { afterEach, beforeEach, expect, test } from "bun:test";
import { Window } from "happy-dom";

import { installSubmitBusy } from "../../resources/js/controllers/_submit_busy.js";

let testWindow;

beforeEach(() => {
    testWindow = new Window({ url: "http://localhost" });
    globalThis.window = testWindow;
    globalThis.document = testWindow.document;
    globalThis.CustomEvent = testWindow.CustomEvent;
    document.body.innerHTML = `
        <form id="settings">
            <button id="save" type="submit" data-busy-layout="auto">Save</button>
            <button id="other" type="submit" data-busy-layout="auto">Save and close</button>
            <button id="plain" type="submit">Plain</button>
        </form>
        <button id="external" type="submit" form="settings" data-busy-layout="overlay">Save from header</button>
    `;
    installSubmitBusy(document);
});

afterEach(() => {
    testWindow.close();
});

const button = (id) => document.getElementById(id);

function submission(type, submitter, target = button("save").form) {
    target.dispatchEvent(new CustomEvent(type, { bubbles: true, detail: { formSubmission: { submitter } } }));
}

function morph(target, attributeName) {
    const event = new CustomEvent("turbo:before-morph-attribute", {
        bubbles: true,
        cancelable: true,
        detail: { attributeName, mutationType: "remove" },
    });
    target.dispatchEvent(event);

    return event.defaultPrevented;
}

test("marks the submitter Turbo reports until its submission ends", () => {
    submission("turbo:submit-start", button("save"));

    expect(button("save").hasAttribute("data-busy")).toBe(true);
    expect(button("other").hasAttribute("data-busy")).toBe(false);

    submission("turbo:submit-end", button("save"));

    expect(button("save").hasAttribute("data-busy")).toBe(false);
});

test("marks a submitter outside its form", () => {
    submission("turbo:submit-start", button("external"));

    expect(button("external").hasAttribute("data-busy")).toBe(true);
});

test("ignores submitters that did not opt in and submissions without a submitter", () => {
    submission("turbo:submit-start", button("plain"));
    submission("turbo:submit-start", null);

    expect(document.querySelectorAll("[data-busy]")).toHaveLength(0);
});

test("waits for the delay before marking, and never marks a submission that ends sooner", async () => {
    button("save").setAttribute("data-busy-delay", "20");

    submission("turbo:submit-start", button("save"));
    expect(button("save").hasAttribute("data-busy")).toBe(false);
    submission("turbo:submit-end", button("save"));
    await new Promise((resolve) => setTimeout(resolve, 40));
    expect(button("save").hasAttribute("data-busy")).toBe(false);

    submission("turbo:submit-start", button("save"));
    await new Promise((resolve) => setTimeout(resolve, 40));
    expect(button("save").hasAttribute("data-busy")).toBe(true);
});

test("keeps the mark through a morph during the request, and releases it after", () => {
    submission("turbo:submit-start", button("save"));

    expect(morph(button("save"), "data-busy")).toBe(true);
    expect(morph(button("save"), "class")).toBe(false);

    submission("turbo:submit-end", button("save"));

    expect(morph(button("save"), "data-busy")).toBe(false);
});

test("releases every mark before Turbo caches the page", () => {
    submission("turbo:submit-start", button("save"));
    submission("turbo:submit-start", button("external"));

    document.dispatchEvent(new CustomEvent("turbo:before-cache"));

    expect(document.querySelectorAll("[data-busy]")).toHaveLength(0);
});

test("forgets a submitter removed before its submission ended", () => {
    const removed = button("save");
    submission("turbo:submit-start", removed);
    removed.remove();

    document.dispatchEvent(new CustomEvent("turbo:load"));

    expect(removed.hasAttribute("data-busy")).toBe(false);
});

test("installs once per document", () => {
    installSubmitBusy(document);
    submission("turbo:submit-start", button("save"));
    submission("turbo:submit-end", button("save"));

    expect(button("save").hasAttribute("data-busy")).toBe(false);
});
