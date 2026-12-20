import { afterEach, beforeEach, expect, mock, test } from "bun:test";
import { Window } from "happy-dom";

import { installCommands, isInvokerOf, listenForCommands, syncInvokers } from "../../resources/js/controllers/_commands.js";

let testWindow;
let cleanups;

beforeEach(() => {
    testWindow = new Window({ url: "http://localhost" });
    globalThis.window = testWindow;
    globalThis.document = testWindow.document;
    globalThis.Event = testWindow.Event;
    globalThis.CustomEvent = testWindow.CustomEvent;
    globalThis.MouseEvent = testWindow.MouseEvent;
    cleanups = [];
    document.body.innerHTML = `
        <button id="open" type="button" commandfor="panel" command="--open" aria-expanded="false">Open</button>
        <button id="toggle" type="button" commandfor="panel" command="--toggle" aria-expanded="false"><span>Toggle</span></button>
        <button id="native" type="button" commandfor="panel" command="toggle-popover">Native</button>
        <button id="submit" type="submit" commandfor="panel" command="--open">Submit</button>
        <div id="panel"></div>
        <div id="other"></div>
    `;
});

afterEach(() => {
    cleanups.forEach((cleanup) => cleanup());
    testWindow.close();
});

function command(target, name, source = null) {
    const event = new Event("command", { cancelable: true });
    Object.defineProperties(event, { command: { value: name }, source: { value: source } });
    target.dispatchEvent(event);
}

function overlay(element) {
    let open = false;
    const handlers = {
        open: mock((source) => { open = true; return source; }),
        close: mock(() => { open = false; }),
        isOpen: () => open,
    };
    cleanups.push(listenForCommands(element, handlers));

    return handlers;
}

test("runs open, close and toggle commands and ignores others", () => {
    const panel = overlay(document.getElementById("panel"));
    const source = document.getElementById("open");

    command(document.getElementById("panel"), "--open", source);
    expect(panel.open).toHaveBeenCalledWith(source);
    command(document.getElementById("panel"), "--toggle");
    expect(panel.close).toHaveBeenCalledTimes(1);
    command(document.getElementById("panel"), "--toggle");
    expect(panel.open).toHaveBeenCalledTimes(2);
    command(document.getElementById("panel"), "--close");
    command(document.getElementById("panel"), "--select");
    command(document.getElementById("panel"), "show-modal");

    expect(panel.close).toHaveBeenCalledTimes(2);
    expect(panel.open).toHaveBeenCalledTimes(2);
});

test("an exclusive source asks the other overlays to close before opening", () => {
    const element = document.getElementById("panel");
    const target = overlay(element);
    const requests = [];
    document.addEventListener("hotwire:overlay-exclusive-open", (event) => {
        requests.push({ element: event.detail.element, opened: target.open.mock.calls.length });
    });
    const source = document.getElementById("open");

    command(element, "--open", source);
    expect(requests).toHaveLength(0);

    source.setAttribute("data-command-exclusive", "");
    command(element, "--open", source);

    expect(requests).toEqual([{ element, opened: 1 }]);
    expect(target.open).toHaveBeenCalledTimes(2);
});

test("runs only the commands an overlay accepts", () => {
    const element = document.getElementById("panel");
    const source = document.getElementById("open");
    source.setAttribute("data-command-exclusive", "");
    const close = mock(() => {});
    const open = mock(() => {});
    const requests = [];
    document.addEventListener("hotwire:overlay-exclusive-open", () => requests.push(true));
    cleanups.push(listenForCommands(element, { open, close, isOpen: () => true, commands: ["--close"] }));

    command(element, "--toggle", source);
    command(element, "--open", source);
    expect(close).not.toHaveBeenCalled();
    expect(open).not.toHaveBeenCalled();
    expect(requests).toHaveLength(0);

    command(element, "--close", source);
    expect(close).toHaveBeenCalledWith(source);
});

test("stops listening after cleanup", () => {
    const element = document.getElementById("panel");
    const open = mock(() => {});
    listenForCommands(element, { open, close: () => {}, isOpen: () => false })();

    command(element, "--open");

    expect(open).not.toHaveBeenCalled();
});

test("reflects the state on the invokers that track it", () => {
    syncInvokers(document.getElementById("panel"), true);

    expect(document.getElementById("open").getAttribute("aria-expanded")).toBe("true");
    expect(document.getElementById("toggle").getAttribute("aria-expanded")).toBe("true");
    expect(document.getElementById("native").hasAttribute("aria-expanded")).toBe(false);
});

test("recognises clicks on a panel's own invokers", () => {
    const panel = document.getElementById("panel");

    expect(isInvokerOf(document.querySelector("#toggle span"), panel)).toBe(true);
    expect(isInvokerOf(document.getElementById("other"), panel)).toBe(false);
});

test("delivers custom commands from button clicks where the browser lacks Invoker Commands", () => {
    installCommands(document);
    const panel = overlay(document.getElementById("panel"));
    const click = (id) => document.getElementById(id).dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true }));

    click("toggle");
    expect(panel.open).toHaveBeenCalledWith(document.getElementById("toggle"));

    click("native");
    click("submit");
    expect(panel.open).toHaveBeenCalledTimes(1);

    const prevented = new MouseEvent("click", { bubbles: true, cancelable: true });
    document.getElementById("open").addEventListener("click", (event) => event.preventDefault(), { once: true });
    document.getElementById("open").dispatchEvent(prevented);
    expect(panel.open).toHaveBeenCalledTimes(1);
});
