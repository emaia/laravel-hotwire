import { expect, test } from "@playwright/test";
import { execFileSync } from "node:child_process";
import { compileCssFixture, packageSourceEntrypoint } from "../../scripts/css_build_contract.js";

let css;
let bundle;
let html;

test.beforeAll(async () => {
    bundle = execFileSync("bun", ["build", "tests/Browser/fixtures/overlay_commands.js", "--target=browser", "--format=iife"]).toString();
    css = await compileCssFixture(packageSourceEntrypoint("../../vendor/emaia/laravel-hotwire/resources/css/presets/nova.css"));
    html = execFileSync(process.env.PHP_BINARY ?? "php", ["tests/Browser/fixtures/render_overlay_commands.php"]).toString();
});

test.beforeEach(async ({ page }) => {
    await page.setViewportSize({ width: 600, height: 700 });
    await page.setContent(`<!doctype html><meta charset="utf-8"><style>${css}</style><main>${html}</main>`);
    await page.evaluate(() => {
        window.events = [];
        for (const type of ["modal:opened", "modal:closed", "sheet:opened", "sheet:closed", "popover:opened", "dropdown:opened", "dropdown:closed"]) {
            document.addEventListener(type, (event) => {
                window.events.push({ type, trigger: event.detail?.trigger?.id ?? null, source: event.detail?.source ?? null });
            });
        }
    });
    await page.addScriptTag({ content: bundle });
});

test("a button outside a modal opens it by id and gets the focus back when another button closes it", async ({ page }) => {
    const modal = page.locator("#saved-searches");
    const opener = page.locator("#open-modal");

    await opener.click();

    await expect(modal).toHaveAttribute("data-state", "open");
    await expect(page.getByRole("dialog", { name: "Saved searches" })).toBeVisible();
    await expect(opener).toHaveAttribute("aria-expanded", "true");
    await expect.poll(() => page.evaluate(() => window.events.find((event) => event.type === "modal:opened"))).toEqual({
        type: "modal:opened",
        trigger: "open-modal",
        source: null,
    });

    await page.locator("#close-modal").click();

    await expect(modal).toHaveAttribute("data-state", "closed");
    await expect(opener).toHaveAttribute("aria-expanded", "false");
    await expect(opener).toBeFocused();
    expect(await page.evaluate(() => window.events.find((event) => event.type === "modal:closed").source)).toBe("command");
});

test("application code opens an overlay with a CommandEvent", async ({ page }) => {
    await page.evaluate(() => {
        document.getElementById("saved-searches").dispatchEvent(
            new CommandEvent("command", { command: "--open", source: document.getElementById("open-sheet") }),
        );
    });

    await expect(page.locator("#saved-searches")).toHaveAttribute("data-state", "open");
    await expect(page.getByRole("dialog", { name: "Saved searches" })).toBeVisible();
});

test("an exclusive button inside a sheet closes it and opens the modal with the focus", async ({ page }) => {
    await page.locator("#open-sheet").click();
    await expect(page.locator("#site-menu")).toHaveAttribute("data-state", "open");

    await page.locator("#whatsapp").click();

    await expect(page.locator("#site-menu")).toHaveAttribute("data-state", "closed");
    await expect(page.locator("#contact")).toHaveAttribute("data-state", "open");
    await expect(page.getByRole("dialog", { name: "Contact" })).toBeVisible();
    await expect.poll(() => page.evaluate(() => document.getElementById("contact").contains(document.activeElement))).toBe(true);
});

test("a sheet closes when its close-when query starts to match and refuses to open while it matches", async ({ page }) => {
    await page.locator("#open-sheet").click();
    await expect(page.locator("#site-menu")).toHaveAttribute("data-state", "open");

    await page.setViewportSize({ width: 1000, height: 700 });

    await expect(page.locator("#site-menu")).toHaveAttribute("data-state", "closed");
    expect(await page.evaluate(() => window.events.find((event) => event.type === "sheet:closed").source)).toBe("media");
    await expect.poll(() => page.evaluate(() => document.body.classList.contains("overflow-hidden"))).toBe(false);

    await page.locator("#open-sheet").click();
    await page.waitForTimeout(100);
    await expect(page.locator("#site-menu")).toHaveAttribute("data-state", "closed");

    await page.setViewportSize({ width: 600, height: 700 });
    await page.locator("#open-sheet").click();
    await expect(page.locator("#site-menu")).toHaveAttribute("data-state", "open");
});

test("a toggle button outside a popover opens and closes it instead of reopening after the outside click", async ({ page }) => {
    const toggle = page.locator("#toggle-popover");
    const panel = page.locator("#price-panel");

    await toggle.click();
    await expect(panel).toBeVisible();
    await expect(toggle).toHaveAttribute("aria-expanded", "true");

    await toggle.click();
    await expect(panel).toBeHidden();
    await expect(toggle).toHaveAttribute("aria-expanded", "false");

    await toggle.click();
    await page.mouse.click(580, 650);
    await expect(panel).toBeHidden();
});

test("a button outside a dropdown opens its menu, which announces opening and closing", async ({ page }) => {
    await page.locator("#open-dropdown").click();

    await expect(page.locator("#sort-menu")).toBeVisible();
    await expect(page.locator("#sort-menu")).toHaveAttribute("data-state", "open");
    await expect.poll(() => page.evaluate(() => window.events.some((event) => event.type === "dropdown:opened"))).toBe(true);

    await page.keyboard.press("Escape");

    await expect(page.locator("#sort-menu")).toBeHidden();
    expect(await page.evaluate(() => window.events.some((event) => event.type === "dropdown:closed"))).toBe(true);
});
