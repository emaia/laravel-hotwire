import { afterEach, expect, mock, test } from "bun:test";

import { mountController } from "../../../resources/js/helpers/test_stimulus.js";
import ScrollTopController from "../../../resources/js/controllers/turbo/scroll_top_controller.js";

let mounted;

afterEach(async () => {
    await mounted?.cleanup();
    mounted = null;
});

const nextFrame = () => new Promise((resolve) => requestAnimationFrame(() => resolve()));

function click(element, init = {}) {
    element.addEventListener("click", (event) => event.preventDefault(), { once: true });
    element.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true, button: 0, ...init }));
}

function fetchFrom(target, frameId = "results") {
    target.dispatchEvent(new CustomEvent("turbo:before-fetch-request", {
        bubbles: true,
        detail: { fetchOptions: { headers: { "Turbo-Frame": frameId } } },
    }));
}

// Mimic Turbo replacing the frame content: the clicked link goes away and the focus falls back to <body>.
async function render({ top = -400 } = {}) {
    const frame = mounted.root;
    document.activeElement?.blur?.();
    frame.innerHTML = '<h1>Page 2</h1><a id="next" href="/search?page=3">Next</a>';
    const heading = frame.querySelector("h1");
    heading.getBoundingClientRect = () => ({ top });
    heading.scrollIntoView = mock(() => {});
    frame.getBoundingClientRect = () => ({ top });
    frame.scrollIntoView = mock(() => {});
    frame.dispatchEvent(new CustomEvent("turbo:frame-render", { bubbles: true }));
    await nextFrame();
    await nextFrame();
    await nextFrame();

    return { frame, heading };
}

test.serial("scrolls up to the frame and focuses it after a link inside loads a page", async () => {
    await mount();
    click(document.getElementById("next"));
    fetchFrom(mounted.root);

    const { frame } = await render();

    expect(frame.scrollIntoView).toHaveBeenCalledWith({ block: "start", behavior: "instant" });
    expect(document.activeElement).toBe(frame);
    expect(frame.getAttribute("tabindex")).toBe("-1");
});

test.serial("scrolls to the element the selector names", async () => {
    await mount({ selector: "h1" });
    click(document.getElementById("next"));
    fetchFrom(mounted.root);

    const { frame, heading } = await render();

    expect(heading.scrollIntoView).toHaveBeenCalledTimes(1);
    expect(frame.scrollIntoView).not.toHaveBeenCalled();
    expect(document.activeElement).toBe(heading);
});

test.serial("falls back to the frame when the selector is invalid", async () => {
    await mount({ selector: "h1[" });
    click(document.getElementById("next"));
    fetchFrom(mounted.root);

    const { frame, heading } = await render();

    expect(frame.scrollIntoView).toHaveBeenCalledTimes(1);
    expect(heading.scrollIntoView).not.toHaveBeenCalled();
});

test.serial("counts links outside the frame that target it", async () => {
    await mount();
    click(document.getElementById("outside-link"));
    fetchFrom(mounted.root);

    const { frame } = await render();

    expect(frame.scrollIntoView).toHaveBeenCalledTimes(1);
});

test.serial("keeps the position for submissions, polling and links elsewhere", async () => {
    await mount();

    click(document.querySelector("form button"));
    fetchFrom(document.querySelector("form"));
    let { frame } = await render();
    expect(frame.scrollIntoView).not.toHaveBeenCalled();

    fetchFrom(mounted.root);
    ({ frame } = await render());
    expect(frame.scrollIntoView).not.toHaveBeenCalled();

    click(document.getElementById("other-link"));
    fetchFrom(document.getElementById("other"), "other");
    fetchFrom(mounted.root);
    ({ frame } = await render());
    expect(frame.scrollIntoView).not.toHaveBeenCalled();
});

test.serial("ignores clicks that do not navigate the frame", async () => {
    await mount();
    const next = document.getElementById("next");

    click(next, { metaKey: true });
    click(document.getElementById("anchor"));
    click(document.getElementById("download"));
    fetchFrom(mounted.root);
    const { frame } = await render();

    expect(frame.scrollIntoView).not.toHaveBeenCalled();
});

test.serial("does not scroll when the top is already on screen", async () => {
    await mount();
    click(document.getElementById("next"));
    fetchFrom(mounted.root);

    const { frame } = await render({ top: 120 });

    expect(frame.scrollIntoView).not.toHaveBeenCalled();
});

test.serial("uses the first child with a box when the frame has none", async () => {
    await mount({ style: "display: contents" });
    click(document.getElementById("next"));
    fetchFrom(mounted.root);

    const { frame, heading } = await render();

    expect(heading.scrollIntoView).toHaveBeenCalledTimes(1);
    expect(frame.scrollIntoView).not.toHaveBeenCalled();
});

async function mount({ selector = "", style = "" } = {}) {
    mounted = await mountController(
        "turbo--scroll-top",
        ScrollTopController,
        `<turbo-frame id="results" style="${style}" data-controller="turbo--scroll-top" data-turbo--scroll-top-selector-value="${selector}">
            <form action="/search"><button>Apply</button></form>
            <a id="next" href="/search?page=2">Next</a>
            <a id="anchor" href="#map">Map</a>
            <a id="download" href="/export.csv" download>Export</a>
        </turbo-frame>
        <a id="outside-link" href="/search?page=2" data-turbo-frame="results">Page 2</a>
        <turbo-frame id="other"><a id="other-link" href="/other">Other</a></turbo-frame>`,
    );
}
