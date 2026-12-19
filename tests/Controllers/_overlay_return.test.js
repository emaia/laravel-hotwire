import { afterEach, beforeEach, expect, test } from "bun:test";
import { Window } from "happy-dom";

import { registerOverlayStreamActions } from "../../resources/js/controllers/_overlay_return.js";

// The actions install once per page, as they do in the browser.
const StreamActions = {};
const records = new Map();
registerOverlayStreamActions((id) => records.get(id), StreamActions, () => {});

let testWindow;

beforeEach(() => {
    testWindow = new Window({ url: "http://localhost" });
    globalThis.window = testWindow;
    globalThis.document = testWindow.document;
    globalThis.Event = testWindow.Event;
    records.clear();
});

afterEach(() => {
    testWindow.close();
});

function record({ returnContext = null } = {}) {
    const root = document.createElement("div");
    const frame = document.createElement("turbo-frame");
    frame.innerHTML = `<form><button type="submit">Save</button></form>`;
    root.append(frame);
    document.body.append(root);
    // A closed overlay makes the return stale, which is the failure path under test.
    const entry = { root, frame, returnContext, otherFormsAtSubmission: new Set(), controller: () => ({ isOpen: false }) };
    records.set("overlay", entry);

    return entry;
}

function streamReturn() {
    const template = document.createElement("template");
    template.innerHTML = "<p>Returned</p>";
    StreamActions["hotwire-overlay-return"].call({ getAttribute: () => "overlay", templateElement: template });
}

test("reports a failed return for an overlay opened without a return link", () => {
    const entry = record();

    streamReturn();

    const status = entry.frame.querySelector('[role="alert"]');
    expect(status.textContent).toContain("return destination changed");
    expect(document.activeElement).toBe(status);
    expect(entry.frame.querySelector('button[type="submit"]').disabled).toBe(true);
});

test("reports a failed return with the region's translated message", () => {
    const region = document.createElement("div");
    region.dataset.overlayReturnError = "Salvo, mas o destino do retorno mudou.";
    const entry = record({ returnContext: { region, link: null } });

    streamReturn();

    expect(entry.frame.querySelector('[role="alert"]').textContent).toBe("Salvo, mas o destino do retorno mudou.");
});
