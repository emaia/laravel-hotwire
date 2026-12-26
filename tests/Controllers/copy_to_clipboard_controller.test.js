import { afterEach, beforeEach, expect, mock, test } from "bun:test";

import { mountController, wait } from "../../resources/js/helpers/test_stimulus.js";
import CopyToClipboardController from "../../resources/js/controllers/copy_to_clipboard_controller.js";

let mounted;
let writeTextMock;
let resolveClipboard;
let rejectClipboard;

beforeEach(() => {
    writeTextMock = mock(() => {
        return new Promise((resolve, reject) => {
            resolveClipboard = resolve;
            rejectClipboard = reject;
        });
    });
    globalThis.navigator = { clipboard: { writeText: writeTextMock } };
});

afterEach(async () => {
    await mounted?.cleanup();
    mounted = null;
});

// --- copy action ---

test.serial("copy writes source target value to clipboard", async () => {
    await mount(`
        <input data-copy-to-clipboard-target="source" value="hello world" />
        <button type="button" data-copy-to-clipboard-target="button"
                data-action="copy-to-clipboard#copy">Copy</button>
    `);

    document.querySelector("button").click();
    await wait(0);

    expect(writeTextMock).toHaveBeenCalledWith("hello world");
});

test.serial("a copyable input reads its own live value even when other fields share its name", async () => {
    mounted = await mountController("copy-to-clipboard", CopyToClipboardController, `
        <input name="code" value="unrelated" />
        <span data-slot="input-wrapper" data-copyable>
            <input name="code" value="old" />
            <span data-controller="copy-to-clipboard" data-copy-to-clipboard-from-value=":scope > input">
                <button data-action="copy-to-clipboard#copy">Copy</button>
            </span>
        </span>
    `);
    document.querySelector("[data-copyable] input").value = "updated";
    document.querySelector("button").click();

    expect(writeTextMock).toHaveBeenCalledWith("updated");
});

test.serial("copy writes source target innerHTML when value is empty", async () => {
    await mount(`
        <span data-copy-to-clipboard-target="source">inner content</span>
        <button type="button" data-copy-to-clipboard-target="button"
                data-action="copy-to-clipboard#copy">Copy</button>
    `);

    document.querySelector("button").click();
    await wait(0);

    expect(writeTextMock).toHaveBeenCalledWith("inner content");
});

test.serial("copy prevents default event", async () => {
    await mount(`
        <input data-copy-to-clipboard-target="source" value="text" />
        <button type="button" data-copy-to-clipboard-target="button"
                data-action="copy-to-clipboard#copy">Copy</button>
    `);

    const button = document.querySelector("button");
    const event = new MouseEvent("click", { cancelable: true, bubbles: true });
    button.dispatchEvent(event);

    expect(event.defaultPrevented).toBe(true);
});

// --- copied feedback ---

test.serial("copied updates button innerHTML with success content", async () => {
    await mount(
        `<input data-copy-to-clipboard-target="source" value="text" />
        <button type="button" data-copy-to-clipboard-target="button"
                data-action="copy-to-clipboard#copy">Copy</button>`,
        { "data-copy-to-clipboard-success-content-value": "Copied!" },
    );

    const button = document.querySelector("button");
    const scheduler = installFakeFeedbackScheduler();
    button.click();
    resolveClipboard();
    await wait(0);

    expect(button.innerHTML).toBe("Copied!");
});

test.serial("copied resets button innerHTML after successDuration", async () => {
    await mount(
        `<input data-copy-to-clipboard-target="source" value="text" />
        <button type="button" data-copy-to-clipboard-target="button"
                data-action="copy-to-clipboard#copy">Copy</button>`,
        {
            "data-copy-to-clipboard-success-content-value": "Copied!",
            "data-copy-to-clipboard-success-duration-value": "50",
        },
    );

    const button = document.querySelector("button");
    const scheduler = installFakeFeedbackScheduler();
    button.click();
    resolveClipboard();
    await wait(0);

    expect(button.innerHTML).toBe("Copied!");

    expect(scheduler.pending()[0].duration).toBe(50);
    scheduler.runNext();

    expect(button.innerHTML).toBe("Copy");
});

test.serial("multiple rapid copies cancel the previous timeout", async () => {
    await mount(
        `<input data-copy-to-clipboard-target="source" value="text" />
        <button type="button" data-copy-to-clipboard-target="button"
                data-action="copy-to-clipboard#copy">Copy</button>`,
        {
            "data-copy-to-clipboard-success-content-value": "Copied!",
            "data-copy-to-clipboard-success-duration-value": "200",
        },
    );

    const button = document.querySelector("button");
    const scheduler = installFakeFeedbackScheduler();

    button.click();
    resolveClipboard();
    await wait(0);
    expect(button.innerHTML).toBe("Copied!");
    const firstTimer = scheduler.pending()[0];

    // Second copy before timeout fires
    let resolve2;
    writeTextMock = mock(() => new Promise((r) => { resolve2 = r; }));
    globalThis.navigator = { clipboard: { writeText: writeTextMock } };

    button.click();
    resolve2();
    await wait(0);

    expect(firstTimer.cancelled).toBe(true);
    expect(button.innerHTML).toBe("Copied!");

    scheduler.runNext();
    expect(button.innerHTML).toBe("Copy");
});

test.serial("successDuration defaults to 2000ms", async () => {
    await mount(
        `<input data-copy-to-clipboard-target="source" value="text" />
        <button type="button" data-copy-to-clipboard-target="button"
                data-action="copy-to-clipboard#copy">Copy</button>`,
        { "data-copy-to-clipboard-success-content-value": "Copied!" },
    );

    const button = document.querySelector("button");
    const scheduler = installFakeFeedbackScheduler();
    button.click();
    resolveClipboard();
    await wait(0);

    expect(button.innerHTML).toBe("Copied!");
});

// --- no button target ---

test.serial("is a no-op when no button target exists", async () => {
    await mount(`
        <input data-copy-to-clipboard-target="source" value="text" />
        <button type="button" data-action="copy-to-clipboard#copy">Copy</button>
    `);

    const button = document.querySelector("button");
    expect(() => button.click()).not.toThrow();
});

// --- composed feedback ---

test.serial("dispatches copied from the activating control after success without replacing its content", async () => {
    await mount(`
        <input data-copy-to-clipboard-target="source" value="text">
        <button type="button" data-copy-to-clipboard-target="button" data-action="copy-to-clipboard#copy">
            Copy <template>Confirmation</template>
        </button>
    `);
    const button = mounted.root.querySelector("button");
    const template = button.querySelector("template");
    const copied = mock();
    mounted.root.addEventListener("copy-to-clipboard:copied", copied);

    button.click();
    expect(copied).not.toHaveBeenCalled();
    resolveClipboard();
    await wait(0);

    expect(copied).toHaveBeenCalledTimes(1);
    expect(copied.mock.calls[0][0].target === button).toBe(true);
    expect(button.querySelector("template") === template).toBe(true);
    expect(button.textContent).toContain("Copy");
});

test.serial("a failed write does not replace feedback or dispatch copied", async () => {
    await mountFeedback();
    const button = mounted.root.querySelector("button");
    const copied = mock();
    mounted.root.addEventListener("copy-to-clipboard:copied", copied);

    button.click();
    rejectClipboard(new Error("Clipboard permission denied"));
    await wait(0);

    expect(copied).not.toHaveBeenCalled();
    expect(button.querySelector("[data-copy-to-clipboard-target=feedback]").textContent).toBe("Copy");
});

test.serial("cache preparation restores only the feedback region and invalidates pending writes", async () => {
    await mountFeedback();
    const button = mounted.root.querySelector("button");
    const feedback = button.querySelector("[data-copy-to-clipboard-target=feedback]");
    const template = button.querySelector("template");
    const copied = mock();
    const scheduler = installFakeFeedbackScheduler();
    mounted.root.addEventListener("copy-to-clipboard:copied", copied);
    button.click();
    resolveClipboard();
    await wait(0);

    expect(feedback.textContent).toBe("Checked");
    expect(button.getAttribute("aria-label")).toBe("Copy");
    expect(button.querySelector("template") === template).toBe(true);
    const timer = scheduler.pending()[0];

    button.click();
    document.dispatchEvent(new Event("turbo:before-cache"));
    expect(timer.cancelled).toBe(true);
    expect(feedback.textContent).toBe("Copy");
    resolveClipboard();
    await wait(0);

    expect(copied).toHaveBeenCalledTimes(1);
    expect(feedback.textContent).toBe("Copy");
    expect(scheduler.pending()).toHaveLength(0);
});

test.serial("a write from a previous connection cannot show feedback after reconnect", async () => {
    await mountFeedback();
    const button = mounted.root.querySelector("button");
    const copied = mock();
    mounted.root.addEventListener("copy-to-clipboard:copied", copied);

    button.click();
    mounted.controller.disconnect();
    mounted.controller.connect();
    resolveClipboard();
    await wait(0);

    expect(copied).not.toHaveBeenCalled();
    expect(button.querySelector("[data-copy-to-clipboard-target=feedback]").textContent).toBe("Copy");
});

test.serial("a write for an outdated source cannot show feedback after the value changes", async () => {
    await mountFeedback();
    const button = mounted.root.querySelector("button");
    const copied = mock();
    mounted.root.addEventListener("copy-to-clipboard:copied", copied);

    button.click();
    mounted.root.querySelector("input").value = "Replacement";
    resolveClipboard();
    await wait(0);

    expect(copied).not.toHaveBeenCalled();
    expect(button.querySelector("[data-copy-to-clipboard-target=feedback]").textContent).toBe("Copy");
});

// --- text, from and success template ---

test.serial("copies the text value when there is no source target", async () => {
    await mount(`<button type="button" data-action="copy-to-clipboard#copy">Copy</button>`,
        { "data-copy-to-clipboard-text-value": "OS-20261204-186-00132" });

    mounted.root.querySelector("button").click();
    await wait(0);

    expect(writeTextMock).toHaveBeenCalledWith("OS-20261204-186-00132");
});

test.serial("copies the text of the element named by from", async () => {
    await mount(`<button type="button" data-action="copy-to-clipboard#copy">Copy</button>`,
        { "data-copy-to-clipboard-from-value": "#os-number" });
    document.body.insertAdjacentHTML("beforeend", `<h1 id="os-number">OS-20261204-186-00132 <span>Received</span></h1>`);

    mounted.root.querySelector("button").click();
    await wait(0);

    expect(writeTextMock).toHaveBeenCalledWith("OS-20261204-186-00132 Received");
    document.getElementById("os-number").remove();
});

test.serial("copies the value of a form field named by from", async () => {
    await mount(`<button type="button" data-action="copy-to-clipboard#copy">Copy</button>`,
        { "data-copy-to-clipboard-from-value": "#invite" });
    document.body.insertAdjacentHTML("beforeend", `<input id="invite" value="https://example.test/invite">`);

    mounted.root.querySelector("button").click();
    await wait(0);

    expect(writeTextMock).toHaveBeenCalledWith("https://example.test/invite");
    document.getElementById("invite").remove();
});

test.serial("from reads value only from form fields", async () => {
    await mount(`<button type="button" data-action="copy-to-clipboard#copy">Copy</button>`,
        { "data-copy-to-clipboard-from-value": "#order-item" });
    document.body.insertAdjacentHTML("beforeend", `<ol><li id="order-item" value="7">Order A-42</li></ol>`);

    mounted.root.querySelector("button").click();
    await wait(0);

    expect(writeTextMock).toHaveBeenCalledWith("Order A-42");
    document.getElementById("order-item").closest("ol").remove();
});

test.serial("a missing or invalid from target copies nothing", async () => {
    await mount(`<button type="button" data-action="copy-to-clipboard#copy">Copy</button>`,
        { "data-copy-to-clipboard-from-value": "#missing" });
    mounted.root.querySelector("button").click();
    mounted.controller.fromValue = "[";
    mounted.root.querySelector("button").click();
    await wait(0);

    expect(writeTextMock).not.toHaveBeenCalled();
});

test.serial("shows the success template inside the feedback target and restores it", async () => {
    await mount(`
        <button type="button" data-copy-to-clipboard-target="button" data-action="copy-to-clipboard#copy">
            <span data-copy-to-clipboard-target="feedback"><svg data-icon="copy"></svg></span>
            <template data-copy-to-clipboard-target="success"><svg data-icon="check"></svg></template>
        </button>
    `, { "data-copy-to-clipboard-text-value": "OS-1" });
    const feedback = mounted.root.querySelector("[data-copy-to-clipboard-target=feedback]");
    const scheduler = installFakeFeedbackScheduler();

    mounted.root.querySelector("button").click();
    resolveClipboard();
    await wait(0);
    expect(feedback.querySelector("svg").dataset.icon).toBe("check");

    scheduler.runWith(2000);
    expect(feedback.querySelector("svg").dataset.icon).toBe("copy");
});

test.serial("a text value that changes during the write shows no confirmation", async () => {
    await mount(`<button type="button" data-action="copy-to-clipboard#copy">Copy</button>`,
        { "data-copy-to-clipboard-text-value": "OS-1" });
    const copied = mock();
    mounted.root.addEventListener("copy-to-clipboard:copied", copied);

    mounted.root.querySelector("button").click();
    mounted.controller.textValue = "OS-2";
    resolveClipboard();
    await wait(0);

    expect(copied).not.toHaveBeenCalled();
});

// --- status announcements ---

test.serial("announces the success message and clears it after successDuration", async () => {
    await mountStatus();
    const status = mounted.root.querySelector("[role=status]");
    const scheduler = installFakeFeedbackScheduler();
    mounted.root.querySelector("button").click();
    resolveClipboard();
    await wait(0);

    expect(status.textContent).toBe("");
    scheduler.runWith(100);
    expect(status.textContent).toBe("Copied to clipboard");

    scheduler.runWith(2000);
    expect(status.textContent).toBe("");
});

test.serial("a repeated copy clears the status so the same message is announced again", async () => {
    await mountStatus();
    const status = mounted.root.querySelector("[role=status]");
    const button = mounted.root.querySelector("button");
    const scheduler = installFakeFeedbackScheduler();
    button.click();
    resolveClipboard();
    await wait(0);
    scheduler.runWith(100);

    button.click();
    resolveClipboard();
    await wait(0);
    expect(status.textContent).toBe("");
    expect(scheduler.pending().filter((timer) => timer.duration === 100)).toHaveLength(1);

    scheduler.runWith(100);
    expect(status.textContent).toBe("Copied to clipboard");
});

test.serial("cache preparation clears the status", async () => {
    await mountStatus();
    const status = mounted.root.querySelector("[role=status]");
    const scheduler = installFakeFeedbackScheduler();
    mounted.root.querySelector("button").click();
    resolveClipboard();
    await wait(0);
    scheduler.runWith(100);

    document.dispatchEvent(new Event("turbo:before-cache"));

    expect(status.textContent).toBe("");
    expect(scheduler.pending()).toHaveLength(0);
});

test.serial("a failed write announces nothing", async () => {
    await mountStatus();
    const scheduler = installFakeFeedbackScheduler();
    mounted.root.querySelector("button").click();
    rejectClipboard(new Error("Clipboard permission denied"));
    await wait(0);

    expect(scheduler.pending()).toHaveLength(0);
    expect(mounted.root.querySelector("[role=status]").textContent).toBe("");
});

// --- connect stores original content ---

test.serial("connect stores the original button innerHTML", async () => {
    await mount(
        `<input data-copy-to-clipboard-target="source" value="text" />
        <button type="button" data-copy-to-clipboard-target="button"
                data-action="copy-to-clipboard#copy"><strong>Copy text</strong></button>`,
        { "data-copy-to-clipboard-success-content-value": "Copied!" },
    );

    const button = document.querySelector("button");
    const scheduler = installFakeFeedbackScheduler();
    button.click();
    resolveClipboard();
    await wait(0);

    expect(button.innerHTML).toBe("Copied!");

    expect(scheduler.pending()[0].duration).toBe(2000);
    scheduler.runNext();

    expect(button.innerHTML).toBe("<strong>Copy text</strong>");
});

// --- share action ---

async function mountShare(extraAttrs = {}) {
    await mount(`
        <button type="button" aria-label="Share" data-copy-to-clipboard-target="button" data-action="copy-to-clipboard#share">
            <span data-copy-to-clipboard-target="feedback">Share</span>
        </button>
        <span role="status" data-copy-to-clipboard-target="status"></span>
    `, {
        "data-copy-to-clipboard-success-content-value": "Checked",
        "data-copy-to-clipboard-success-message-value": "Link copied",
        ...extraAttrs,
    });
}

test.serial("share opens the share sheet with the link, title and text", async () => {
    const shared = [];
    globalThis.navigator.share = mock(async (data) => shared.push(data));
    await mountShare({
        "data-copy-to-clipboard-text-value": "https://example.com/houses/42",
        "data-copy-to-clipboard-share-title-value": "House 42",
        "data-copy-to-clipboard-share-text-value": "Look at this one",
    });
    const events = [];
    mounted.root.addEventListener("copy-to-clipboard:shared", () => events.push("shared"));

    document.querySelector("button").click();
    await wait(0);

    expect(shared).toEqual([{ url: "https://example.com/houses/42", title: "House 42", text: "Look at this one" }]);
    expect(events).toEqual(["shared"]);
    expect(writeTextMock).not.toHaveBeenCalled();
    expect(document.querySelector("[data-copy-to-clipboard-target='feedback']").textContent).toBe("Share");
});

test.serial("share treats a closed share sheet as nothing happening", async () => {
    globalThis.navigator.share = mock(async () => {
        throw new DOMException("Share canceled", "AbortError");
    });
    await mountShare({ "data-copy-to-clipboard-text-value": "https://example.com" });
    const events = [];
    mounted.root.addEventListener("copy-to-clipboard:shared", () => events.push("shared"));
    mounted.root.addEventListener("copy-to-clipboard:copied", () => events.push("copied"));

    document.querySelector("button").click();
    await wait(0);

    expect(events).toEqual([]);
    expect(writeTextMock).not.toHaveBeenCalled();
});

test.serial("share copies the link when the share sheet fails for a reason other than closing it", async () => {
    for (const failure of [new DOMException("Not allowed", "NotAllowedError"), new TypeError("Invalid data")]) {
        globalThis.navigator.share = mock(async () => {
            throw failure;
        });
        await mountShare({ "data-copy-to-clipboard-text-value": "https://example.com/houses/42" });

        document.querySelector("button").click();
        await wait(0);
        resolveClipboard();
        await wait(0);

        expect(writeTextMock).toHaveBeenLastCalledWith("https://example.com/houses/42");
        expect(document.querySelector("[data-copy-to-clipboard-target='feedback']").textContent).toBe("Checked");
        await mounted.cleanup();
        mounted = null;
    }
});

test.serial("share copies the link when the browser cannot check it", async () => {
    globalThis.navigator.share = mock(async () => {});
    globalThis.navigator.canShare = () => {
        throw new TypeError("Invalid URL");
    };
    await mountShare({ "data-copy-to-clipboard-text-value": "https://example.com" });

    document.querySelector("button").click();
    await wait(0);
    resolveClipboard();
    await wait(0);

    expect(navigator.share).not.toHaveBeenCalled();
    expect(writeTextMock).toHaveBeenCalledWith("https://example.com/");
});

test.serial("share resolves a relative link against the page", async () => {
    await mountShare({ "data-copy-to-clipboard-text-value": "/houses/42" });

    document.querySelector("button").click();
    resolveClipboard();
    await wait(0);

    expect(writeTextMock).toHaveBeenCalledWith("http://localhost/houses/42");
});

test.serial("share copies the link and confirms it where there is no share sheet", async () => {
    await mountShare({ "data-copy-to-clipboard-text-value": "https://example.com/houses/42" });

    document.querySelector("button").click();
    resolveClipboard();
    await wait(0);

    expect(writeTextMock).toHaveBeenCalledWith("https://example.com/houses/42");
    expect(document.querySelector("[data-copy-to-clipboard-target='feedback']").textContent).toBe("Checked");
});

test.serial("share copies instead when the browser cannot share this link", async () => {
    globalThis.navigator.share = mock(async () => {});
    globalThis.navigator.canShare = () => false;
    await mountShare({ "data-copy-to-clipboard-text-value": "https://example.com" });

    document.querySelector("button").click();
    resolveClipboard();
    await wait(0);

    expect(navigator.share).not.toHaveBeenCalled();
    expect(writeTextMock).toHaveBeenCalledWith("https://example.com/");
});

test.serial("share uses the page address at the time of the click without a link", async () => {
    await mountShare();
    window.history.replaceState({}, "", "/houses/42?photo=3");

    document.querySelector("button").click();
    resolveClipboard();
    await wait(0);

    expect(writeTextMock).toHaveBeenCalledWith("http://localhost/houses/42?photo=3");
});

async function mount(html, extraAttrs = {}) {
    const attrs = Object.entries(extraAttrs)
        .map(([k, v]) => `${k}="${v}"`)
        .join(" ");
    mounted = await mountController(
        "copy-to-clipboard",
        CopyToClipboardController,
        `<div data-controller="copy-to-clipboard" ${attrs}>${html}</div>`,
    );
}

async function mountFeedback() {
    await mount(`
        <input data-copy-to-clipboard-target="source" value="text">
        <button type="button" aria-label="Copy" data-copy-to-clipboard-target="button" data-action="copy-to-clipboard#copy">
            <span data-copy-to-clipboard-target="feedback" aria-hidden="true">Copy</span>
            <template>Confirmation</template>
        </button>
    `, { "data-copy-to-clipboard-success-content-value": "Checked" });
}

async function mountStatus() {
    await mount(`
        <input data-copy-to-clipboard-target="source" value="text">
        <button type="button" aria-label="Copy" data-copy-to-clipboard-target="button" data-action="copy-to-clipboard#copy">Copy</button>
        <span role="status" data-copy-to-clipboard-target="status"></span>
    `, { "data-copy-to-clipboard-success-message-value": "Copied to clipboard" });
}

function installFakeFeedbackScheduler() {
    const timers = [];

    mounted.controller.setFeedbackTimer = (callback, duration) => {
        const timer = { callback, duration, cancelled: false };
        timers.push(timer);

        return timer;
    };

    mounted.controller.clearFeedbackTimer = (timer) => {
        if (timer) timer.cancelled = true;
    };

    return {
        pending() {
            return timers.filter((timer) => !timer.cancelled);
        },
        runWith(duration) {
            const timer = this.pending().find((candidate) => candidate.duration === duration);

            if (!timer) {
                throw new Error(`Expected a pending copy feedback timer of ${duration}ms.`);
            }

            timer.cancelled = true;
            timer.callback();
        },
        runNext() {
            const timer = this.pending()[0];

            if (!timer) {
                throw new Error("Expected a pending copy feedback timer.");
            }

            timer.cancelled = true;
            timer.callback();
        },
    };
}
