import { expect, test } from "@playwright/test";
import { execFileSync } from "node:child_process";
import { compileCssFixture, packageSourceEntrypoint } from "../../scripts/css_build_contract.js";

let css;
let bundle;
let html;

test.beforeAll(async () => {
    bundle = execFileSync("bun", ["build", "tests/Browser/fixtures/start_visible.js", "--target=browser", "--format=iife"], { maxBuffer: 64 * 1024 * 1024 }).toString();
    css = await compileCssFixture(packageSourceEntrypoint("../../vendor/emaia/laravel-hotwire/resources/css/presets/nova.css"));
    html = execFileSync(process.env.PHP_BINARY ?? "php", ["tests/Browser/fixtures/render_start_visible.php"]).toString();
});

test.beforeEach(async ({ page }) => {
    await page.setViewportSize({ width: 800, height: 600 });
    await page.setContent(`<!doctype html><meta charset="utf-8"><style>${css}</style><main><div style="height: 2000px">Intro</div>${html}</main>`);
    await page.addScriptTag({ content: bundle });
});

test("a chart further down the page mounts only as it nears the screen, without moving the page", async ({ page }) => {
    const chart = page.locator("#revenue");
    await expect(chart).toHaveAttribute("data-controller", "start-visible");
    const before = await chart.boundingBox();

    await page.waitForTimeout(200);
    await expect(chart.locator("canvas")).toHaveCount(0);

    await chart.scrollIntoViewIfNeeded();

    await expect(chart).toHaveAttribute("data-controller", "start-visible chart");
    await expect(chart.locator("canvas")).toHaveCount(1);
    const after = await chart.boundingBox();
    expect(after.height).toBe(before.height);
});

test("a morph keeps a started chart connected", async ({ page }) => {
    const chart = page.locator("#revenue");
    await chart.scrollIntoViewIfNeeded();
    await expect(chart.locator("canvas")).toHaveCount(1);

    await page.evaluate((markup) => {
        window.Turbo.renderStreamMessage(`<turbo-stream action="update" method="morph" target="wrapper"><template>${markup}</template></turbo-stream>`);
    }, html.replace('<div id="wrapper">', "").replace(/<\/div>\s*$/, ""));
    await page.waitForTimeout(300);

    await expect(chart).toHaveAttribute("data-controller", "start-visible chart");
    await expect(chart.locator("canvas")).toHaveCount(1);
    expect(await page.evaluate(() => window.chartConnects)).toBe(1);
});
