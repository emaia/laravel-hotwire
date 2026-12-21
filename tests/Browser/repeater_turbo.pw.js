import { expect, test } from "@playwright/test";
import { execFileSync } from "node:child_process";
import { createServer } from "node:http";

let bundle;
let server;
let origin;
let saved;

test.beforeAll(async () => {
    bundle = execFileSync("bun", ["build", "tests/Browser/fixtures/repeater_turbo.js", "--target=browser", "--format=iife"]).toString();
    server = createServer((request, response) => {
        const url = new URL(request.url, "http://localhost");
        if (url.pathname === "/bundle.js") {
            response.writeHead(200, { "content-type": "text/javascript" });
            response.end(bundle);

            return;
        }
        if (request.method === "POST") {
            let body = "";
            request.on("data", (chunk) => (body += chunk));
            request.on("end", () => {
                saved = [...new URLSearchParams(body).entries()]
                    .map(([name, value]) => [name.match(/^items\[(\d+)\]\[question\]$/)?.[1], value])
                    .filter(([index]) => index !== undefined);
                response.writeHead(303, { location: url.searchParams.get("back") ?? "/" });
                response.end();
            });

            return;
        }

        response.writeHead(200, { "cache-control": "no-store", "content-type": "text/html; charset=utf-8" });
        response.end(page({ permanent: url.pathname === "/permanent", frame: url.pathname === "/frame" }));
    });
    await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
    origin = `http://127.0.0.1:${server.address().port}`;
});

test.afterAll(async () => {
    await new Promise((resolve) => server.close(resolve));
});

test.beforeEach(() => {
    saved = [["0", "Where?"], ["1", "When?"]];
});

const item = (index, value = "") => `
    <div data-repeater-target="item" data-index="${index}">
        <input aria-label="Question ${index}" name="items[${index}][question]" value="${value}">
        <button type="button" data-repeater-target="remove" data-action="repeater#remove">Remove ${index}</button>
    </div>`;

function page({ permanent = false, frame = false } = {}) {
    return `<!doctype html>
<html>
<head><meta charset="utf-8"><meta name="turbo-refresh-method" content="morph"><script src="/bundle.js" defer></script></head>
<body>
    ${frame ? '<turbo-frame id="faq-frame">' : ""}
    <form id="faq" action="${frame ? "/?back=/frame" : "/"}" method="post" data-controller="unsaved-changes">
        <div id="keep" ${permanent ? "data-turbo-permanent" : ""}>
        <div id="questions" data-controller="repeater">
            <input type="hidden" name="items" value="">
            <div data-repeater-target="list">${saved.map(([index, value]) => item(index, value)).join("")}</div>
            <template data-repeater-target="template">${item("__INDEX__").replace(' data-index="__INDEX__"', "")}</template>
            <button type="button" data-repeater-target="add" data-action="repeater#add">Add</button>
        </div>
        </div>
        <button type="submit">Save</button>
    </form>
    ${frame ? "</turbo-frame>" : ""}
</body>
</html>`;
}

const blocked = (page) => page.evaluate(() => {
    window.confirm = () => false;
    const event = new Event("turbo:before-visit", { cancelable: true });
    window.dispatchEvent(event);

    return event.defaultPrevented;
});

test("rebases on the items the server renders after a save, so removing a saved item is a change", async ({ page }) => {
    await page.goto(origin);
    const repeater = page.locator("#questions");
    await expect(page.getByRole("button", { name: "Add" })).toBeEnabled();

    await page.getByRole("button", { name: "Add" }).click();
    await page.getByRole("textbox", { name: "Question 2" }).fill("Why?");
    await expect(repeater).toHaveAttribute("data-unsaved-change", "");

    await page.evaluate(() => (window.marker = document.getElementById("questions")));
    await page.getByRole("button", { name: "Save" }).click();
    await expect.poll(() => saved.map(([index]) => index)).toEqual(["0", "1", "2"]);
    await expect(page.getByRole("button", { name: "Remove 2" })).toBeVisible();
    expect(await page.evaluate(() => window.marker === document.getElementById("questions"))).toBe(true);
    await expect(repeater).not.toHaveAttribute("data-unsaved-change");

    await page.getByRole("button", { name: "Remove 2" }).click();
    await expect(repeater).toHaveAttribute("data-unsaved-change", "");
    expect(await blocked(page)).toBe(true);
});

test("never repeats the index of an item that arrived without the add button", async ({ page }) => {
    await page.goto(origin);
    await expect(page.getByRole("button", { name: "Add" })).toBeEnabled();

    await page.evaluate((html) => {
        document.querySelector("[data-repeater-target='list']").insertAdjacentHTML("beforeend", html);
    }, item(5, "From a stream"));
    await expect(page.getByRole("button", { name: "Remove 5" })).toBeVisible();

    await page.getByRole("button", { name: "Add" }).click();

    await expect(page.getByRole("textbox", { name: "Question 6" })).toBeFocused();
    const indices = await page.locator("[data-repeater-target='item']").evaluateAll((items) => items.map((item) => item.dataset.index));
    expect(indices).toEqual(["0", "1", "5", "6"]);
});

test("keeps local changes through a page refresh that does not morph the repeater", async ({ page }) => {
    await page.goto(`${origin}/permanent`);
    const repeater = page.locator("#questions");
    await expect(page.getByRole("button", { name: "Add" })).toBeEnabled();

    await page.getByRole("button", { name: "Add" }).click();
    await expect(repeater).toHaveAttribute("data-unsaved-change", "");

    await page.evaluate(() => {
        window.confirm = () => true;
        window.morphed = new Promise((resolve) => document.addEventListener("turbo:morph", resolve, { once: true }));
        window.Turbo.visit(window.location.href, { action: "replace" });
    });
    await page.evaluate(() => window.morphed);

    await expect(page.getByRole("textbox", { name: "Question 2" })).toBeVisible();
    await expect(repeater).toHaveAttribute("data-unsaved-change", "");
});

test("starts from the saved items when the frame around it renders after a save", async ({ page }) => {
    await page.goto(`${origin}/frame`);
    await expect(page.getByRole("button", { name: "Add" })).toBeEnabled();

    await page.getByRole("button", { name: "Add" }).click();
    await page.getByRole("textbox", { name: "Question 2" }).fill("Why?");
    await page.getByRole("button", { name: "Save" }).click();

    await expect(page.getByRole("button", { name: "Remove 2" })).toBeVisible();
    await expect.poll(() => saved.map(([index]) => index)).toEqual(["0", "1", "2"]);
    const repeater = page.locator("#questions");
    await expect(repeater).not.toHaveAttribute("data-unsaved-change");

    await page.getByRole("button", { name: "Remove 2" }).click();
    await expect(repeater).toHaveAttribute("data-unsaved-change", "");
});
