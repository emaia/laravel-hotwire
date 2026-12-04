import { afterEach, expect, spyOn, test } from "bun:test";

import { mountController, wait } from "../../resources/js/helpers/test_stimulus.js";
import ClearInputController from "../../resources/js/controllers/clear_input_controller.js";
import { normalizeSnapshot } from "../../resources/js/controllers/_snapshot.js";

let mounted;

afterEach(async () => {
    await mounted?.cleanup();
    mounted = null;
});

test.serial("does not rewrite snapshot metadata while handling keyboard input and focus", async () => {
    await mount(`
        <span data-controller="clear-input">
            <input type="search" data-clear-input-target="input" value="Trees" />
            <button data-clear-input-target="clearButton" data-state="hidden"></button>
        </span>
    `);
    const input = document.querySelector("input");
    const button = document.querySelector("button");
    const inputWrites = spyOn(input, "setAttribute");
    const buttonWrites = spyOn(button, "setAttribute");
    try {
        input.focus();
        for (let index = 0; index < 5; index++) {
            input.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowLeft", bubbles: true }));
            input.value = `Trees ${index}`;
            input.dispatchEvent(new Event("input", { bubbles: true }));
        }
        window.dispatchEvent(new Event("pageshow"));
        document.dispatchEvent(new Event("turbo:render"));

        expect(inputWrites.mock.calls.filter(([name]) => name === "data-hotwire-snapshot")).toHaveLength(0);
        expect(buttonWrites.mock.calls.filter(([name]) => name === "data-hotwire-snapshot")).toHaveLength(0);
        expect(input.hasAttribute("data-clear-input-filled")).toBe(true);
        expect(button.dataset.state).toBe("visible");
    } finally {
        inputWrites.mockRestore();
        buttonWrites.mockRestore();
    }
});

test.serial("records both target baselines before synchronizing a search focused before lazy connection", async () => {
    class FocusedSearch extends ClearInputController {
        initialize() {
            super.initialize();
            this.inputTarget.focus();
        }
    }
    mounted = await mountController(
        "clear-input",
        FocusedSearch,
        `
        <span data-controller="clear-input">
            <input type="search" data-clear-input-target="input" value="Trees" />
            <button data-clear-input-target="clearButton" data-state="hidden"></button>
        </span>
    `,
    );
    expect(document.querySelector("button").dataset.state).toBe("visible");
    const copy = mounted.root.cloneNode(true);
    normalizeSnapshot(copy);
    expect(copy.querySelector("button").dataset.state).toBe("hidden");
    expect(copy.querySelector("input").hasAttribute("data-clear-input-filled")).toBe(false);
});

test.serial(
    "normalizes detached search snapshots without changing the live control or application classes",
    async () => {
        await mount(`
        <span data-controller="clear-input" class="app-root">
            <input type="search" data-clear-input-target="input" class="app-input" value="Trees" />
            <button data-clear-input-target="clearButton" class="app-button" data-state="hidden"></button>
        </span>
    `);
        const input = document.querySelector("input");
        input.focus();
        const copy = mounted.root.cloneNode(true);
        normalizeSnapshot(copy);

        expect(copy.querySelector("input").hasAttribute("data-hotwire-escape-clear")).toBe(false);
        expect(copy.className).toBe("app-root");
        expect(copy.querySelector("input").className).toBe("app-input");
        expect(copy.querySelector("input").value).toBe("Trees");
        expect(copy.querySelector("button").className).toBe("app-button");
        expect(copy.querySelector("button").dataset.state).toBe("hidden");
        expect(input.hasAttribute("data-hotwire-escape-clear")).toBe(true);
        expect(input.hasAttribute("data-clear-input-filled")).toBe(true);
        expect(document.querySelector("button").dataset.state).toBe("visible");
    },
);

test.serial("tracks connection independently of the input's visual filled state", async () => {
    await mount(`
        <span data-controller="clear-input">
            <input type="search" data-clear-input-target="input" />
            <button data-clear-input-target="clearButton"></button>
        </span>
    `);

    const input = document.querySelector("input");
    expect(input.hasAttribute("data-hotwire-escape-clear")).toBe(true);
    expect(input.hasAttribute("data-clear-input-filled")).toBe(false);
    mounted.application.unload("clear-input");
    expect(input.hasAttribute("data-hotwire-escape-clear")).toBe(false);
    input.value = "Trees";
    window.dispatchEvent(new Event("pageshow"));
    expect(input.hasAttribute("data-clear-input-filled")).toBe(false);
});

test.serial("does not advertise Escape clearing for a clearable text input", async () => {
    await mount(`
        <span data-controller="clear-input">
            <input type="text" data-clear-input-target="input" value="Trees" />
            <button data-clear-input-target="clearButton"></button>
        </span>
    `);
    const input = document.querySelector("input");
    expect(input.hasAttribute("data-hotwire-escape-clear")).toBe(false);
    document.querySelector("button").click();
    expect(input.value).toBe("");
});

test.serial("resynchronizes programmatic values on keydown without consuming normal keys", async () => {
    await mount(`
        <span data-controller="clear-input">
            <input type="search" data-clear-input-target="input" />
            <button data-clear-input-target="clearButton" data-state="hidden"></button>
        </span>
    `);

    const input = document.querySelector("input");
    input.focus();
    input.value = "Trees";
    const event = new KeyboardEvent("keydown", { key: "ArrowLeft", bubbles: true, cancelable: true });
    input.dispatchEvent(event);

    expect(input.hasAttribute("data-clear-input-filled")).toBe(true);
    expect(document.querySelector("button").dataset.state).toBe("visible");
    expect(input.value).toBe("Trees");
    expect(event.defaultPrevented).toBe(false);
});

test.serial("adds filled state on connect when input has a value", async () => {
    await mount(`
        <span data-controller="clear-input">
            <input data-clear-input-target="input" value="hello" />
            <button data-clear-input-target="clearButton"></button>
        </span>
    `);

    const input = document.querySelector("input");
    expect(input.hasAttribute("data-clear-input-filled")).toBe(true);
});

test.serial("does not add filled state when input is empty", async () => {
    await mount(`
        <span data-controller="clear-input">
            <input data-clear-input-target="input" />
            <button data-clear-input-target="clearButton"></button>
        </span>
    `);

    const input = document.querySelector("input");
    expect(input.hasAttribute("data-clear-input-filled")).toBe(false);
});

test.serial("leaves clear button visibility CSS to the shared foundation", async () => {
    await mount(`
        <span data-controller="clear-input">
            <input data-clear-input-target="input" value="hello" />
            <button data-clear-input-target="clearButton"></button>
        </span>
    `);

    expect(document.head.querySelectorAll("style")).toHaveLength(0);
});

test.serial("re-applies filled state after turbo:render (morph scenario)", async () => {
    await mount(`
        <span data-controller="clear-input">
            <input data-clear-input-target="input" value="hello" />
            <button data-clear-input-target="clearButton"></button>
        </span>
    `);

    const input = document.querySelector("input");
    expect(input.hasAttribute("data-clear-input-filled")).toBe(true);

    // Simulate Turbo morph: idiomorph rewrites the class attribute from
    // server HTML which does not contain the runtime-added data-clear-input-filled attribute.
    input.removeAttribute("data-clear-input-filled");
    // value remains because the morphed server HTML reflects old() input
    input.value = "morphed content";

    document.dispatchEvent(new Event("turbo:render", { bubbles: true }));
    await wait(0);

    expect(input.hasAttribute("data-clear-input-filled")).toBe(true);
});

test.serial("removes filled state after morph when input becomes empty", async () => {
    await mount(`
        <span data-controller="clear-input">
            <input data-clear-input-target="input" value="hello" />
            <button data-clear-input-target="clearButton"></button>
        </span>
    `);

    const input = document.querySelector("input");
    input.value = "";

    document.dispatchEvent(new Event("turbo:render", { bubbles: true }));
    await wait(0);

    expect(input.hasAttribute("data-clear-input-filled")).toBe(false);
});

test.serial("shows button when input receives focus and has a value", async () => {
    await mount(`
        <span data-controller="clear-input">
            <input data-clear-input-target="input" value="hello" />
            <button data-clear-input-target="clearButton" data-state="hidden"></button>
        </span>
    `);

    const input = document.querySelector("input");
    const button = document.querySelector("[data-clear-input-target='clearButton']");

    input.focus();
    await wait(0);

    expect(button.dataset.state).toBe("visible");
});

test.serial("keeps button visible when focus moves to clear button within span", async () => {
    await mount(`
        <span data-controller="clear-input">
            <input data-clear-input-target="input" value="hello" />
            <button data-clear-input-target="clearButton" data-state="hidden"></button>
        </span>
    `);

    const input = document.querySelector("input");
    const button = document.querySelector("[data-clear-input-target='clearButton']");

    input.focus();
    await wait(0);
    expect(button.dataset.state).toBe("visible");

    const focusoutEvent = new Event("focusout", { bubbles: true });
    focusoutEvent.relatedTarget = button;
    input.dispatchEvent(focusoutEvent);
    await wait(0);

    expect(button.dataset.state).toBe("visible");
});

test.serial("hides button when focus leaves the span", async () => {
    await mount(`
        <span data-controller="clear-input">
            <input data-clear-input-target="input" value="hello" />
            <button data-clear-input-target="clearButton" data-state="hidden"></button>
        </span>
        <button id="outside">Outside</button>
    `);

    const input = document.querySelector("input");
    const button = document.querySelector("[data-clear-input-target='clearButton']");
    const outside = document.getElementById("outside");

    input.focus();
    await wait(0);
    expect(button.dataset.state).toBe("visible");

    const focusoutEvent = new Event("focusout", { bubbles: true });
    focusoutEvent.relatedTarget = outside;
    input.dispatchEvent(focusoutEvent);
    await wait(0);

    expect(button.dataset.state).toBe("hidden");
});

test.serial("hides button when input value becomes empty", async () => {
    await mount(`
        <span data-controller="clear-input">
            <input data-clear-input-target="input" value="hello" />
            <button data-clear-input-target="clearButton" data-state="hidden"></button>
        </span>
    `);

    const input = document.querySelector("input");
    const button = document.querySelector("[data-clear-input-target='clearButton']");

    input.focus();
    await wait(0);
    expect(button.dataset.state).toBe("visible");

    input.value = "";
    input.dispatchEvent(new Event("input", { bubbles: true }));
    await wait(0);

    expect(button.dataset.state).toBe("hidden");
});

test.serial("dispatches native input before clear-input:cleared when cleared", async () => {
    await mount(`
        <span data-controller="clear-input">
            <input data-clear-input-target="input" value="hello" />
            <button data-clear-input-target="clearButton"></button>
        </span>
    `);

    const input = document.querySelector("input");
    const button = document.querySelector("[data-clear-input-target='clearButton']");
    const events = [];

    input.addEventListener("input", () => events.push(`input:${input.value}`));
    let detail;
    input.addEventListener("clear-input:cleared", (event) => {
        events.push(`cleared:${input.value}`);
        detail = event.detail;
    });

    button.dispatchEvent(new MouseEvent("click", { bubbles: true, detail: 1 }));

    expect(input.value).toBe("");
    expect(events).toEqual(["input:", "cleared:"]);
    expect(detail).toEqual({});
});

for (const attribute of ["disabled", "readonly"]) {
    test.serial(`does not clear or emit events when the input becomes ${attribute}`, async () => {
        await mount(`
            <span data-controller="clear-input">
                <input data-clear-input-target="input" value="hello" />
                <button data-clear-input-target="clearButton"></button>
            </span>
        `);

        const input = document.querySelector("input");
        const events = [];
        input.setAttribute(attribute, "");
        input.addEventListener("input", () => events.push("input"));
        input.addEventListener("clear-input:cleared", () => events.push("clear-input:cleared"));

        document.querySelector("button").click();

        expect(input.value).toBe("hello");
        expect(events).toEqual([]);
    });
}

test.serial("Escape emits the clear contract for search inputs and consumes only that key", async () => {
    await mount(`
        <span data-controller="clear-input">
            <input type="search" data-clear-input-target="input" value="hello" />
            <button data-clear-input-target="clearButton"></button>
        </span>
    `);
    const input = document.querySelector("input");
    const events = [];
    input.addEventListener("input", () => events.push("input"));
    input.addEventListener("clear-input:cleared", () => events.push("clear-input:cleared"));
    const escape = new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true });
    input.dispatchEvent(escape);

    expect(input.value).toBe("");
    expect(events).toEqual(["input", "clear-input:cleared"]);
    expect(escape.defaultPrevented).toBe(true);
    const emptyEscape = new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true });
    input.dispatchEvent(emptyEscape);
    expect(emptyEscape.defaultPrevented).toBe(false);
    expect(events).toHaveLength(2);
});

for (const scenario of ["text", "readonly", "disabled", "composing", "legacy-composing", "prevented"]) {
    test.serial(`does not consume Escape when ${scenario}`, async () => {
        await mount(`
            <span data-controller="clear-input">
                <input type="${scenario === "text" ? "text" : "search"}" data-clear-input-target="input" value="hello" />
                <button data-clear-input-target="clearButton"></button>
            </span>
        `);
        const input = document.querySelector("input");
        if (["disabled", "readonly"].includes(scenario)) input.setAttribute(scenario, "");
        const event = new KeyboardEvent("keydown", {
            key: "Escape",
            bubbles: true,
            cancelable: true,
            isComposing: scenario === "composing",
            keyCode: scenario === "legacy-composing" ? 229 : 0,
        });
        if (scenario === "prevented") event.preventDefault();
        input.dispatchEvent(event);
        expect(input.value).toBe("hello");
        expect(event.defaultPrevented).toBe(scenario === "prevented");
    });
}

async function mount(html) {
    mounted = await mountController("clear-input", ClearInputController, html);
}
