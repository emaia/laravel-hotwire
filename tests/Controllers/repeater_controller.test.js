import { afterEach, expect, test } from "bun:test";

import { mountController, wait } from "../../resources/js/helpers/test_stimulus.js";
import RepeaterController from "../../resources/js/controllers/repeater_controller.js";

let mounted;

afterEach(async () => {
    await mounted?.cleanup();
    mounted = null;
});

function item(index, value = "") {
    return `
        <div data-repeater-target="item" data-index="${index}">
            <input name="items[${index}][question]" value="${value}" />
            <button type="button" data-repeater-target="moveUp" data-action="repeater#moveUp">Up</button>
            <button type="button" data-repeater-target="moveDown" data-action="repeater#moveDown">Down</button>
            <button type="button" data-repeater-target="remove" data-action="repeater#remove">Remove</button>
        </div>`;
}

async function mount(items = [], attributes = "") {
    mounted = await mountController(
        "repeater",
        RepeaterController,
        `<form>
            <div data-controller="repeater" ${attributes}>
                <div data-repeater-target="list">${items.join("")}</div>
                <template data-repeater-target="template">${item("__INDEX__").replace(' data-index="__INDEX__"', "")}</template>
                <p data-repeater-target="empty">No questions</p>
                <button type="button" data-repeater-target="add" data-action="repeater#add">Add</button>
                <span data-repeater-target="status"></span>
            </div>
        </form>`,
    );

    return mounted;
}

const items = () => [...document.querySelectorAll("[data-repeater-target='list'] > [data-repeater-target='item']")];
const indices = () => items().map((element) => element.dataset.index);
const button = (position, name) => items()[position].querySelector(`[data-repeater-target='${name}']`);
const addButton = () => document.querySelector("[data-repeater-target='add']");

// --- initial state ---

test.serial("disables the edge move buttons and hides the empty state on connect", async () => {
    await mount([item(0), item(1)]);

    expect(button(0, "moveUp").disabled).toBe(true);
    expect(button(0, "moveDown").disabled).toBe(false);
    expect(button(1, "moveDown").disabled).toBe(true);
    expect(document.querySelector("[data-repeater-target='empty']").hidden).toBe(true);
});

test.serial("shows the empty state when there are no items", async () => {
    await mount([]);

    expect(document.querySelector("[data-repeater-target='empty']").hidden).toBe(false);
});

// --- add ---

test.serial("adds an item from the template with an index past every existing one", async () => {
    await mount([item(5), item(2)]);

    addButton().click();

    expect(indices()).toEqual(["5", "2", "6"]);
    expect(items()[2].querySelector("input").name).toBe("items[6][question]");
    expect(document.querySelector("template").innerHTML).toContain("__INDEX__");
});

test.serial("never reuses an index after removing the last item", async () => {
    await mount([item(0), item(1)]);

    button(1, "remove").click();
    addButton().click();

    expect(indices()).toEqual(["0", "2"]);
});

test.serial("focuses the first field of the new item", async () => {
    await mount([item(0)]);

    addButton().click();

    expect(document.activeElement).toBe(items()[1].querySelector("input"));
});

test.serial("replaces a custom placeholder", async () => {
    mounted = await mountController(
        "repeater",
        RepeaterController,
        `<div data-controller="repeater" data-repeater-placeholder-value="__CHILD__">
            <div data-repeater-target="list"></div>
            <template data-repeater-target="template"><div data-repeater-target="item"><input name="links[__CHILD__][url]" /></div></template>
            <button type="button" data-repeater-target="add" data-action="repeater#add">Add</button>
        </div>`,
    );

    addButton().click();

    expect(document.querySelector("[data-repeater-target='list'] input").name).toBe("links[0][url]");
});

test.serial("disables adding at the maximum", async () => {
    await mount([item(0)], 'data-repeater-max-value="2"');

    expect(addButton().disabled).toBe(false);

    addButton().click();

    expect(addButton().disabled).toBe(true);
    expect(items()).toHaveLength(2);
});

test.serial("hides the empty state after adding the first item", async () => {
    await mount([]);

    addButton().click();

    expect(document.querySelector("[data-repeater-target='empty']").hidden).toBe(true);
});

// --- remove ---

test.serial("removes the item and focuses the same control on the next item", async () => {
    await mount([item(0, "a"), item(1, "b"), item(2, "c")]);

    button(1, "remove").click();

    expect(indices()).toEqual(["0", "2"]);
    expect(document.activeElement).toBe(button(1, "remove"));
});

test.serial("focuses the previous item after removing the last one", async () => {
    await mount([item(0), item(1)]);

    button(1, "remove").click();

    expect(document.activeElement).toBe(button(0, "remove"));
});

test.serial("focuses the add button after removing the only item", async () => {
    await mount([item(0)]);

    button(0, "remove").click();

    expect(items()).toHaveLength(0);
    expect(document.activeElement).toBe(addButton());
});

test.serial("keeps the minimum number of items", async () => {
    await mount([item(0), item(1)], 'data-repeater-min-value="1"');

    button(0, "remove").click();

    expect(items()).toHaveLength(1);
    expect(button(0, "remove").disabled).toBe(true);

    button(0, "remove").click();

    expect(items()).toHaveLength(1);
});

// --- move ---

test.serial("moves an item and keeps its keys", async () => {
    await mount([item(0, "a"), item(1, "b"), item(2, "c")]);

    button(2, "moveUp").click();

    expect(indices()).toEqual(["0", "2", "1"]);
    expect(items()[1].querySelector("input").name).toBe("items[2][question]");
    expect(document.activeElement).toBe(button(1, "moveUp"));
});

test.serial("focuses the opposite move button when the item reaches an edge", async () => {
    await mount([item(0), item(1)]);

    button(1, "moveUp").click();

    expect(indices()).toEqual(["1", "0"]);
    expect(button(0, "moveUp").disabled).toBe(true);
    expect(document.activeElement).toBe(button(0, "moveDown"));
});

test.serial("sends the fields in the order on screen", async () => {
    await mount([item(0, "a"), item(1, "b")]);

    button(0, "moveDown").click();

    const form = document.querySelector("form");
    expect([...new FormData(form).keys()]).toEqual(["items[1][question]", "items[0][question]"]);
});

// --- announcements and events ---

test.serial("announces moves with the position", async () => {
    await mount([item(0), item(1), item(2)]);

    button(0, "moveDown").click();
    await wait(20);

    expect(document.querySelector("[data-repeater-target='status']").textContent).toBe("Item moved to position 2 of 3.");
});

test.serial("uses the translated messages", async () => {
    await mount([item(0)], 'data-repeater-added-message-value="Item adicionado."');

    addButton().click();
    await wait(20);

    expect(document.querySelector("[data-repeater-target='status']").textContent).toBe("Item adicionado.");
});

test.serial("dispatches repeater events and a change event for the form", async () => {
    await mount([item(0), item(1)]);
    const events = [];
    const root = document.querySelector("[data-controller='repeater']");

    for (const type of ["repeater:added", "repeater:removed", "repeater:moved"]) {
        root.addEventListener(type, (event) => events.push([type, event.detail.index]));
    }
    document.querySelector("form").addEventListener("change", (event) => events.push(["change", event.target === root]));

    addButton().click();
    await wait(0);
    button(0, "moveDown").click();
    button(2, "remove").click();

    expect(events).toEqual([
        ["repeater:added", "2"],
        ["change", true],
        ["repeater:moved", "0"],
        ["change", true],
        ["repeater:removed", "2"],
        ["change", true],
    ]);
});

// --- unsaved changes ---

test.serial("marks itself changed while the items differ from the rendered ones", async () => {
    await mount([item(0), item(1)]);
    const root = document.querySelector("[data-controller='repeater']");

    expect(root.hasAttribute("data-unsaved-change")).toBe(false);

    button(0, "moveDown").click();
    expect(root.hasAttribute("data-unsaved-change")).toBe(true);

    button(1, "moveUp").click();
    expect(root.hasAttribute("data-unsaved-change")).toBe(false);

    addButton().click();
    expect(root.hasAttribute("data-unsaved-change")).toBe(true);
});

// --- nesting ---

test.serial("leaves a nested repeater's items and buttons alone", async () => {
    mounted = await mountController(
        "repeater",
        RepeaterController,
        `<div data-controller="repeater" id="outer">
            <div data-repeater-target="list">
                <div data-repeater-target="item" data-index="0">
                    <div data-controller="repeater" id="inner" data-repeater-placeholder-value="__LINK__">
                        <div data-repeater-target="list">
                            <div data-repeater-target="item" data-index="0">
                                <button type="button" data-repeater-target="remove" data-action="repeater#remove">Remove link</button>
                            </div>
                        </div>
                    </div>
                    <button type="button" data-repeater-target="remove" data-action="repeater#remove" id="remove-outer">Remove group</button>
                </div>
            </div>
        </div>`,
    );
    document.querySelector("#inner [data-repeater-target='remove']").click();

    expect(document.querySelectorAll("#inner [data-repeater-target='item']")).toHaveLength(0);
    expect(document.querySelectorAll("#outer > [data-repeater-target='list'] > [data-repeater-target='item']")).toHaveLength(1);
});

// --- server renders ---

const isChanged = () => document.querySelector("[data-controller='repeater']").hasAttribute("data-unsaved-change");

function stream(targets, change = () => {}) {
    const element = document.createElement("turbo-stream");
    Object.defineProperty(element, "targetElements", { value: targets });
    document.body.append(element);
    const event = new CustomEvent("turbo:before-stream-render", {
        bubbles: true,
        detail: { render: async () => change() },
    });
    element.dispatchEvent(event);

    return event.detail.render(element);
}

test.serial("rebases when a morph reaches it, not when only an item's content or a frame inside it renders", async () => {
    mounted = await mountController(
        "repeater",
        RepeaterController,
        `<form><div data-controller="repeater">
            <div data-repeater-target="list">
                <div data-repeater-target="item" data-index="0">
                    <turbo-frame id="details"></turbo-frame>
                    <input name="items[0][question]">
                    <button type="button" data-repeater-target="moveDown" data-action="repeater#moveDown">Down</button>
                </div>
                ${item(1)}
            </div>
        </div></form>`,
    );
    const root = document.querySelector("[data-controller='repeater']");

    button(0, "moveDown").click();
    document.getElementById("details").dispatchEvent(new CustomEvent("turbo:frame-render", { bubbles: true }));
    items()[1].querySelector("input").dispatchEvent(new CustomEvent("turbo:morph-element", { bubbles: true }));
    document.dispatchEvent(new CustomEvent("turbo:morph", { detail: { currentElement: document.body } }));
    expect(isChanged()).toBe(true);

    root.dispatchEvent(new CustomEvent("turbo:morph-element", { bubbles: true }));
    expect(isChanged()).toBe(false);
});

test.serial("keeps local changes through a stream around it, inside an item or elsewhere", async () => {
    await mount([item(0), item(1)]);
    const elsewhere = document.createElement("div");
    document.body.append(elsewhere);
    const form = document.querySelector("form");

    button(0, "moveDown").click();
    await stream([form], () => form.insertAdjacentHTML("beforeend", "<p>Saved a draft</p>"));
    await stream([items()[0].querySelector("input")]);
    await stream([elsewhere]);

    expect(isChanged()).toBe(true);
});

test.serial("applies a stream's additions and removals to the saved items", async () => {
    await mount([item(0), item(1), item(2)]);
    const list = document.querySelector("[data-repeater-target='list']");

    button(0, "moveDown").click();
    await stream([list], () => list.insertAdjacentHTML("beforeend", item(7)));
    expect(isChanged()).toBe(true);

    button(1, "moveUp").click();
    expect(isChanged()).toBe(false);

    addButton().click();
    await stream([list], () => items().find((element) => element.dataset.index === "2").remove());
    expect(isChanged()).toBe(true);

    button(items().length - 1, "remove").click();
    expect(isChanged()).toBe(false);
});

test.serial("keeps a local removal through a stream that adds or removes other items", async () => {
    await mount([item(0), item(1), item(2)]);
    const list = document.querySelector("[data-repeater-target='list']");

    button(2, "remove").click();
    expect(isChanged()).toBe(true);

    await stream([list], () => list.insertAdjacentHTML("beforeend", item(7)));
    expect(isChanged()).toBe(true);

    await stream([list], () => items().find((element) => element.dataset.index === "0").remove());
    expect(isChanged()).toBe(true);
});

test.serial("treats items a stream adds to an unchanged list as saved, in place", async () => {
    await mount([item(0), item(1)]);
    const list = document.querySelector("[data-repeater-target='list']");

    await stream([list], () => list.insertAdjacentHTML("afterbegin", item(5)));
    await stream([items()[1]], () => items()[1].insertAdjacentHTML("afterend", item(6)));

    expect(items().map((element) => element.dataset.index)).toEqual(["5", "0", "6", "1"]);
    expect(isChanged()).toBe(false);
});
