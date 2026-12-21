import { expect, test } from "@playwright/test";
import { execFileSync } from "node:child_process";
import { compileCssFixture, packageSourceEntrypoint } from "../../scripts/css_build_contract.js";

let css;
let bundle;
let html;

test.beforeAll(async () => {
    bundle = execFileSync("bun", ["build", "tests/Browser/fixtures/repeater.js", "--target=browser", "--format=iife"]).toString();
    css = await compileCssFixture(packageSourceEntrypoint("../../vendor/emaia/laravel-hotwire/resources/css/presets/nova.css"));
    html = execFileSync(process.env.PHP_BINARY ?? "php", ["tests/Browser/fixtures/render_repeater.php"]).toString();
});

test.beforeEach(async ({ page }) => {
    await page.setContent(`<!doctype html><meta charset="utf-8"><style>${css}</style><main>${html}</main>`);
    await page.addScriptTag({ content: bundle });
    await expect(page.getByRole("button", { name: "Move up" }).first()).toBeDisabled();
});

const entries = (page) => page.evaluate(() => [...new FormData(document.querySelector("#faq")).entries()]);

test("adds, reorders and removes items with the keyboard and sends them in screen order", async ({ page }) => {
    const list = page.getByRole("list");
    const status = page.getByRole("status");

    await page.getByRole("button", { name: "Add question" }).click();
    await expect(page.getByRole("textbox", { name: "Question 9" })).toBeFocused();
    await page.keyboard.type("Why?");
    await expect(status).toHaveText("Item added.");
    await expect(page.getByRole("button", { name: "Add question" })).toBeDisabled();

    const newItem = list.getByRole("listitem").nth(2);
    await newItem.getByRole("button", { name: "Move up" }).focus();
    await page.keyboard.press("Enter");
    await expect(list.getByRole("listitem").nth(1).getByRole("button", { name: "Move up" })).toBeFocused();
    await expect(status).toHaveText("Item moved to position 2 of 3.");

    await page.keyboard.press("Enter");
    await expect(list.getByRole("listitem").nth(0).getByRole("button", { name: "Move down" })).toBeFocused();
    await expect(status).toHaveText("Item moved to position 1 of 3.");

    expect(await entries(page)).toEqual([
        ["questions", ""],
        ["questions[9][question]", "Why?"],
        ["questions[3][question]", "Where?"],
        ["questions[8][question]", "When?"],
    ]);

    await list.getByRole("listitem").nth(1).getByRole("button", { name: "Remove item" }).click();
    await expect(list.getByRole("listitem").nth(1).getByRole("button", { name: "Remove item" })).toBeFocused();
    await expect(status).toHaveText("Item removed.");
    await expect(page.getByRole("button", { name: "Add question" })).toBeEnabled();
    expect((await entries(page)).map(([name]) => name)).toEqual(["questions", "questions[9][question]", "questions[8][question]"]);
});

test("shows the empty state and still sends the list after removing every item", async ({ page }) => {
    const empty = page.getByText("No questions yet.");
    await expect(empty).toBeHidden();

    await page.getByRole("button", { name: "Remove item" }).first().click();
    await page.getByRole("button", { name: "Remove item" }).first().click();

    await expect(empty).toBeVisible();
    await expect(page.getByRole("button", { name: "Add question" })).toBeFocused();
    expect(await entries(page)).toEqual([["questions", ""]]);
});

test("warns about unsaved changes while the items differ from the rendered ones", async ({ page }) => {
    const blocked = () => page.evaluate(() => {
        window.confirm = () => false;
        const event = new Event("turbo:before-visit", { cancelable: true });
        window.dispatchEvent(event);

        return event.defaultPrevented;
    });

    expect(await blocked()).toBe(false);

    await page.getByRole("button", { name: "Move down" }).first().click();
    expect(await blocked()).toBe(true);

    await page.getByRole("button", { name: "Move up" }).nth(1).click();
    expect(await blocked()).toBe(false);
});

test("moves an item in place without taking focus away from its button", async ({ page }) => {
    const supported = await page.evaluate(() => typeof Element.prototype.moveBefore === "function");
    test.skip(!supported, "moveBefore is not available in this browser");

    await page.getByRole("button", { name: "Add question" }).click();
    const moveUp = page.getByRole("listitem").nth(2).getByRole("button", { name: "Move up" });
    await moveUp.focus();
    await moveUp.evaluate((button) => button.addEventListener("blur", () => (window.blurred = true)));

    await page.keyboard.press("Enter");

    await expect(page.getByRole("listitem").nth(1).getByRole("button", { name: "Move up" })).toBeFocused();
    expect(await page.evaluate(() => window.blurred ?? false)).toBe(false);
});
