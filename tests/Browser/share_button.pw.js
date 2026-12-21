import { expect, test } from "@playwright/test";
import { execFileSync } from "node:child_process";
import { compileCssFixture, packageSourceEntrypoint } from "../../scripts/css_build_contract.js";

let css;
let bundle;
let html;

test.beforeAll(async () => {
    bundle = execFileSync("bun", ["build", "tests/Browser/fixtures/copy_button.js", "--target=browser", "--format=iife"]).toString();
    css = await compileCssFixture(packageSourceEntrypoint("../../vendor/emaia/laravel-hotwire/resources/css/presets/nova.css"));
    html = execFileSync(process.env.PHP_BINARY ?? "php", ["tests/Browser/fixtures/render_share_button.php"]).toString();
});

async function open(page, { share }) {
    await page.clock.install();
    await page.setContent(`<!doctype html><meta charset="utf-8"><style>${css}</style><main>${html}</main>`);
    await page.evaluate((withShare) => {
        window.clipboardWrites = [];
        window.shared = [];
        Object.defineProperty(navigator, "clipboard", { value: { async writeText(value) { window.clipboardWrites.push(value); } } });
        Object.defineProperty(navigator, "share", { value: withShare ? async (data) => window.shared.push(data) : undefined });
    }, share);
    await page.addScriptTag({ content: bundle });
}

test("without a share sheet, the button copies the link and confirms it like the Copy Button", async ({ page }) => {
    await open(page, { share: false });
    const wrapper = page.locator("#icon-share");
    const button = page.getByRole("button", { name: "Share", exact: true });
    const status = wrapper.getByRole("status");

    const statusBox = await status.boundingBox();
    expect(statusBox.width).toBeLessThanOrEqual(1);

    await button.hover();
    await expect(page.getByRole("tooltip")).toHaveText("Share");

    await button.click();
    await expect(page.getByRole("tooltip")).toHaveText("Link copied");
    expect(await page.evaluate(() => window.clipboardWrites)).toEqual(["https://example.com/houses/42"]);
    await expect(wrapper.locator('[data-slot="share-button-icon"] svg path')).toHaveAttribute("d", "M20 6 9 17l-5-5");
    await page.clock.runFor(150);
    await expect(status).toHaveText("Link copied");
});

test("with a share sheet, the button hands it the link, title and text, and shares the page without a link", async ({ page }) => {
    await open(page, { share: true });

    await page.getByRole("button", { name: "Share", exact: true }).click();
    await page.getByRole("button", { name: "Share page" }).click();

    await expect.poll(() => page.evaluate(() => window.shared)).toEqual([
        { url: "https://example.com/houses/42", title: "House 42", text: "Look at this one" },
        { url: await page.evaluate(() => location.href) },
    ]);
    expect(await page.evaluate(() => window.clipboardWrites)).toEqual([]);
    await expect(page.locator("#icon-share").getByRole("status")).toHaveText("");
});
