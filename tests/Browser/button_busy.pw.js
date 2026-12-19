import { expect, test } from "@playwright/test";
import { execFileSync } from "node:child_process";
import { readFile } from "node:fs/promises";
import { compileCssFixture, replacePresetImport } from "../../scripts/css_build_contract.js";

const css = {};
let bundle;
let html;

test.beforeAll(async () => {
    bundle = execFileSync("bun", ["build", "tests/Browser/fixtures/button_busy.js", "--target=browser", "--format=iife"]).toString();
    html = execFileSync(process.env.PHP_BINARY ?? "php", ["tests/Browser/fixtures/render_button_busy.php"]).toString();
    const app = await readFile("stubs/resources/css/app.css", "utf8");
    for (const preset of ["nova", "bloom"]) css[preset] = await compileCssFixture(replacePresetImport(app, preset));
});

// Serve the form and hold each submission until the test answers it, the way a slow server would.
async function open(page, preset) {
    const pending = [];
    // A spinning box measures larger than its square, so geometry is read with the rotation stopped.
    const still = "[data-button-spinner] { animation: none !important; }";
    const document = `<!doctype html><html><head><meta charset="utf-8"><style>${css[preset]}${still}</style></head><body>${html}</body></html>`;
    await page.route("http://busy.test/**", async (route) => {
        if (route.request().method() !== "POST") {
            return route.fulfill({ status: 200, contentType: "text/html", body: document });
        }
        const answer = await new Promise((resolve) => pending.push(resolve));
        if (answer === "abort") return route.abort();

        return route.fulfill({ status: 422, contentType: "text/html", body: document });
    });
    await page.goto("http://busy.test/settings");
    await page.addScriptTag({ content: bundle });

    return {
        answer: async (how = "render") => {
            await expect.poll(() => pending.length).toBeGreaterThan(0);
            pending.shift()(how);
        },
    };
}

function geometry(page, id) {
    return page.locator(`#${id}`).evaluate((button) => {
        const box = (element) => {
            if (!element) return null;
            const { x, y, width, height } = element.getBoundingClientRect();

            return { x, y, width, height, display: getComputedStyle(element).display };
        };

        return {
            button: box(button),
            opacity: getComputedStyle(button).opacity,
            content: box(button.querySelector(':scope > [data-slot="button-content"]')),
            contentOpacity: getComputedStyle(button.querySelector(':scope > [data-slot="button-content"]')).opacity,
            icon: box(button.querySelector('[data-icon="inline-start"]')),
            spinner: box(button.querySelector(":scope > [data-button-spinner]")),
        };
    });
}

for (const preset of ["nova", "bloom"]) {
    test.describe(preset, () => {
        test("a leading icon gives way to the spinner while the label stays", async ({ page }) => {
            const server = await open(page, preset);
            const idle = await geometry(page, "icon-save");
            expect(idle.spinner.display).toBe("none");

            await page.locator("#icon-save").click();
            await expect(page.locator("#icon-save")).toHaveAttribute("data-busy", "");
            const busy = await geometry(page, "icon-save");

            expect(busy.button.width).toBeCloseTo(idle.button.width, 0);
            expect(busy.icon.display).toBe("none");
            expect(busy.spinner.x).toBeCloseTo(idle.icon.x, 0);
            expect(busy.spinner.width).toBeCloseTo(idle.icon.width, 0);
            expect(busy.contentOpacity).toBe("1");
            expect(busy.opacity).toBe("1");
            await expect(page.getByRole("button", { name: "Save changes", exact: true })).toBeDisabled();
            await expect(page.locator("[data-busy]")).toHaveCount(1);

            await server.answer();
            await expect(page.locator("#icon-save")).not.toHaveAttribute("data-busy");
            await expect(page.locator("[data-busy]")).toHaveCount(0);
        });

        for (const id of ["text-save", "forced-overlay", "icon-only", "link-save"]) {
            test(`${id} hides its content in place and centres the spinner`, async ({ page }) => {
                const server = await open(page, preset);
                const button = page.locator(`#${id}`);
                const name = await button.evaluate((element) => element.getAttribute("aria-label") ?? element.textContent.trim().replace(/\s+/g, " "));
                const idle = await geometry(page, id);

                await button.click();
                await expect(button).toHaveAttribute("data-busy", "");
                const busy = await geometry(page, id);

                expect(busy.button.width).toBeCloseTo(idle.button.width, 0);
                expect(busy.button.height).toBeCloseTo(idle.button.height, 0);
                expect(busy.contentOpacity).toBe("0");
                expect(busy.opacity).toBe("1");
                expect(busy.spinner.x + busy.spinner.width / 2).toBeCloseTo(busy.button.x + busy.button.width / 2, 0);
                expect(busy.spinner.y + busy.spinner.height / 2).toBeCloseTo(busy.button.y + busy.button.height / 2, 0);
                await expect(page.getByRole("button", { name, exact: true })).toHaveCount(1);

                await server.answer();
                await expect(page.locator("[data-busy]")).toHaveCount(0);
            });
        }
    });
}

test("a submitter outside its form shows the busy state", async ({ page }) => {
    const server = await open(page, "nova");

    await page.locator("#header-save").click();

    await expect(page.locator("#header-save")).toHaveAttribute("data-busy", "");
    await expect(page.locator("#header-save [data-icon]")).toBeHidden();
    await expect(page.locator("#settings [data-busy]")).toHaveCount(0);
    await server.answer();
    await expect(page.locator("[data-busy]")).toHaveCount(0);
});

test("a failed request releases the busy state", async ({ page }) => {
    const server = await open(page, "nova");

    await page.locator("#text-save").click();
    await expect(page.locator("#text-save")).toHaveAttribute("data-busy", "");
    await server.answer("abort");

    await expect(page.locator("#text-save")).not.toHaveAttribute("data-busy");
});

test("a delay keeps a fast submission from swapping the content", async ({ page }) => {
    const server = await open(page, "nova");
    await page.locator("#delayed").evaluate((button) => {
        window.busySeen = false;
        new MutationObserver(() => { window.busySeen ||= button.hasAttribute("data-busy"); })
            .observe(button, { attributes: true, attributeFilter: ["data-busy"] });
    });

    await page.locator("#delayed").click();
    await page.waitForTimeout(100);
    await server.answer();
    await expect(page.locator("#delayed")).toBeEnabled();
    await page.waitForTimeout(500);
    expect(await page.evaluate(() => window.busySeen)).toBe(false);

    await page.locator("#delayed").click();
    await expect(page.locator("#delayed")).toHaveAttribute("data-busy", "", { timeout: 1000 });
    await server.answer();
});

test("a form submitted without a submitter marks no button and shows its form spinner", async ({ page }) => {
    const server = await open(page, "nova");
    await expect(page.locator("#form-spinner")).toBeHidden();

    await page.locator("#settings").evaluate((form) => form.requestSubmit());

    await expect(page.locator("#form-spinner")).toBeVisible();
    await expect(page.locator("[data-busy]")).toHaveCount(0);
    await server.answer();
    await expect(page.locator("#form-spinner")).toBeHidden();
});
