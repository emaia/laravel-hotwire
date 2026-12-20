import { expect, test } from "@playwright/test";
import { execFileSync } from "node:child_process";
import { compileCssFixture, packageSourceEntrypoint } from "../../scripts/css_build_contract.js";

const html = () => execFileSync(process.env.PHP_BINARY ?? "php", ["tests/Browser/fixtures/render_pagination_responsive.php"]).toString();

for (const preset of ["nova", "bloom"]) {
    test.describe(preset, () => {
        let css;
        let markup;

        test.beforeAll(async () => {
            css = await compileCssFixture(packageSourceEntrypoint(`../../vendor/emaia/laravel-hotwire/resources/css/presets/${preset}.css`));
            markup = html();
        });

        test.beforeEach(async ({ page }) => {
            await page.setViewportSize({ width: 1000, height: 600 });
            await page.setContent(`<!doctype html><meta charset="utf-8"><style>${css}</style><main>${markup}</main>`);
        });

        test("narrow space shows the compact list with the summary under it", async ({ page }) => {
            const nav = page.locator("#narrow nav");

            await expect(nav.locator('[data-layout="compact"]')).toBeVisible();
            await expect(nav.locator('[data-layout="full"]')).toBeHidden();
            await expect(nav.getByText("Page 3 of 106")).toBeVisible();
            await expect(nav.getByRole("link", { name: "Go to previous page" })).toBeVisible();

            const list = await nav.locator('[data-layout="compact"]').boundingBox();
            const summary = await nav.locator('[data-slot="pagination-summary"]').boundingBox();
            expect(summary.y).toBeGreaterThan(list.y + list.height - 1);
            expect(Math.round(list.width)).toBe(360);
        });

        test("wide space shows the numbered list beside the summary", async ({ page }) => {
            const nav = page.locator("#wide nav");

            await expect(nav.locator('[data-layout="full"]')).toBeVisible();
            await expect(nav.locator('[data-layout="compact"]')).toBeHidden();
            await expect(nav.getByRole("link", { name: "106" })).toBeVisible();

            const list = await nav.locator('[data-layout="full"]').boundingBox();
            const summary = await nav.locator('[data-slot="pagination-summary"]').boundingBox();
            expect(Math.abs((summary.y + summary.height / 2) - (list.y + list.height / 2))).toBeLessThan(2);
            expect(summary.x).toBeLessThan(list.x);
        });

        test("the accessibility tree exposes only the visible list", async ({ page }) => {
            const snapshot = await page.locator("#narrow nav").ariaSnapshot();

            expect(snapshot).toContain("Page 3 of 106");
            expect(snapshot).not.toContain('link "106"');
        });
    });
}
