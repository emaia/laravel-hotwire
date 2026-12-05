import { expect, test } from "@playwright/test";
import { execFileSync } from "node:child_process";
import { compileCssFixture, packageSourceEntrypoint } from "../../scripts/css_build_contract.js";

let css;
let bundle;
let html;

test.beforeAll(async () => {
    bundle = execFileSync("bun", ["build", "tests/Browser/fixtures/copy_button.js", "--target=browser", "--format=iife"]).toString();
    css = await compileCssFixture(packageSourceEntrypoint("../../vendor/emaia/laravel-hotwire/resources/css/presets/nova.css"));
    html = execFileSync(process.env.PHP_BINARY ?? "php", ["tests/Browser/fixtures/render_copy_button.php"]).toString();
});

test.beforeEach(async ({ page }) => {
    await page.clock.install();
    await page.setContent(`<!doctype html><meta charset="utf-8"><style>${css}</style><main>${html}</main>`);
    await page.evaluate(() => {
        window.clipboardWrites = [];
        Object.defineProperty(navigator, "clipboard", { value: {
            async writeText(value) { window.clipboardWrites.push(value); },
        } });
    });
    await page.addScriptTag({ content: bundle });
});

test("an icon button shows its label, confirms the copy in place and announces it", async ({ page }) => {
    const wrapper = page.locator("#icon-copy");
    const button = page.getByRole("button", { name: "Copy order number" });
    const tooltip = page.getByRole("tooltip");
    const status = wrapper.getByRole("status");
    const icon = wrapper.locator('[data-slot="copy-button-icon"] svg');

    const statusBox = await status.boundingBox();
    expect(statusBox.width).toBeLessThanOrEqual(1);
    expect(statusBox.height).toBeLessThanOrEqual(1);
    const iconBox = await icon.boundingBox();
    expect(iconBox.width).toBeGreaterThan(0);

    await button.hover();
    await expect(tooltip).toHaveText("Copy order number");

    await button.click();
    await expect(tooltip).toHaveText("Copied");
    expect(await page.evaluate(() => window.clipboardWrites)).toEqual(["OS-20261204-186-00132"]);
    await expect(icon.locator("path")).toHaveAttribute("d", "M20 6 9 17l-5-5");
    await expect(button).toHaveAccessibleName("Copy order number");
    await page.clock.runFor(150);
    await expect(status).toHaveText("Copied");

    await page.clock.runFor(2000);
    await expect(tooltip).toHaveText("Copy order number");
    await expect(icon.locator("path")).not.toHaveAttribute("d", "M20 6 9 17l-5-5");
    await expect(status).toHaveText("");

    await button.click();
    await page.getByRole("link", { name: "Elsewhere" }).hover();
    await expect(tooltip).toHaveCount(0);
});

test("a text button keeps its text, has no hover label and confirms after the copy", async ({ page }) => {
    const button = page.getByRole("button", { name: "Copy number" });
    const tooltip = page.getByRole("tooltip");

    await button.hover();
    await page.clock.runFor(300);
    await expect(tooltip).toHaveCount(0);

    await button.click();
    await expect(tooltip).toHaveText("Copied");
    await expect(button).toContainText("Copy number");
    expect(await page.evaluate(() => window.clipboardWrites)).toEqual(["OS-1"]);

    await page.clock.runFor(2100);
    await expect(tooltip).toHaveCount(0);
});

test("from keeps the line breaks and indentation of preformatted text", async ({ page }) => {
    await page.getByRole("button", { name: "Copy snippet" }).click();

    await expect.poll(() => page.evaluate(() => window.clipboardWrites)).toEqual(["first line\n    indented second line"]);
});

test("from copies the current text of another element by keyboard", async ({ page }) => {
    const button = page.getByRole("button", { name: "Copy heading" });

    await page.locator("#order-number small").evaluate((node) => { node.textContent = "Done"; });
    await button.focus();
    await expect(page.getByRole("tooltip")).toHaveText("Copy heading");
    await page.keyboard.press("Enter");

    await expect(page.getByRole("tooltip")).toHaveText("Copied");
    expect(await page.evaluate(() => window.clipboardWrites)).toEqual(["OS-20261204-186-00132 Done"]);
    await expect(button).toBeFocused();
});
