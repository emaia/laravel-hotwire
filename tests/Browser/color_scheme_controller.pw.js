import { expect, test } from "@playwright/test";
import { execFileSync } from "node:child_process";
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";

test("a theme select stays in sync across toggles, tabs, system changes and Turbo visits", async ({ page, context }) => {
    const html = execFileSync(process.env.PHP_BINARY ?? "php", ["tests/Browser/fixtures/render_control.php", "color_scheme"]).toString();
    await context.route("https://theme.test/**", route => route.fulfill({
        contentType: "text/html",
        body: `<!doctype html><body><main id="controls">${html}</main></body>`,
    }));
    await page.emulateMedia({ colorScheme: "light" });
    await page.goto("https://theme.test/");
    const other = await context.newPage();
    await other.goto("https://theme.test/");
    await other.evaluate(() => localStorage.setItem("hotwire.colorScheme", "dark"));
    await page.addScriptTag({ path: "node_modules/@hotwired/turbo/dist/turbo.es2017-umd.js" });
    await page.addScriptTag({ path: "node_modules/@hotwired/stimulus/dist/stimulus.umd.js" });
    await page.addScriptTag({ content: await browserControllerScript() });
    await page.evaluate(() => window.Stimulus.Application.start().register("color-scheme", window.ColorSchemeController));

    const select = page.getByRole("combobox", { name: "Appearance" });
    const toggle = page.getByRole("button", { name: "Cycle theme" });
    await expect(select).toHaveValue("dark");
    await select.press("ArrowDown");
    await expect(toggle).toHaveAttribute("data-mode", "system");
    await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
    await page.emulateMedia({ colorScheme: "dark" });
    await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
    await expect(select).toHaveValue("system");

    await toggle.click();
    await expect(select).toHaveValue("light");
    await other.evaluate(() => localStorage.setItem("hotwire.colorScheme", "dark"));
    await expect(select).toHaveValue("dark");
    await page.evaluate(() => {
        const controls = document.querySelector("#controls");
        const replacement = controls.cloneNode(true);
        replacement.querySelector('[value="light"]').setAttribute("selected", "");
        replacement.querySelector("a").textContent = "Open settings";
        window.Turbo.renderStreamMessage(`<turbo-stream action="update" method="morph" target="controls">
            <template>${replacement.innerHTML}</template>
        </turbo-stream>`);
    });
    const settings = page.getByRole("link", { name: "Open settings" });
    await expect(settings).toBeVisible();
    await expect(select).toHaveValue("dark");
    await settings.click();
    await expect(page).toHaveURL("https://theme.test/settings");
    await expect(page.getByRole("link", { name: "Settings", exact: true })).toBeVisible();
    await expect(select).toHaveValue("dark");
    await select.selectOption("system");
    await expect(toggle).toHaveAttribute("data-mode", "system");
    await other.close();
});

test("token scopes expose the nearest browser color scheme", async ({ page }) => {
    const tokens = await readFile("resources/css/tokens.css", "utf8");
    await page.emulateMedia({ colorScheme: "dark" });

    await page.setContent(`
        <style>${tokens}</style>
        <main id="default">
            <input id="default-date" type="date">
            <section id="dark" data-theme="dark">
                <input id="dark-date" type="date">
                <div id="light-inside-dark" data-theme="light"></div>
            </section>
            <section id="light" data-theme="light">
                <div id="dark-inside-light" data-theme="dark"></div>
            </section>
        </main>
    `);

    await expect(page.locator("html")).toHaveCSS("color-scheme", "light");
    await expect(page.locator("#default")).toHaveCSS("color-scheme", "light");
    await expect(page.locator("#default-date")).toHaveCSS("color-scheme", "light");
    await expect(page.locator("#dark")).toHaveCSS("color-scheme", "dark");
    await expect(page.locator("#dark-date")).toHaveCSS("color-scheme", "dark");
    await expect(page.locator("#light-inside-dark")).toHaveCSS("color-scheme", "light");
    await expect(page.locator("#light")).toHaveCSS("color-scheme", "light");
    await expect(page.locator("#dark-inside-light")).toHaveCSS("color-scheme", "dark");

    expect(
        await page.locator("#light-inside-dark").evaluate((element) =>
            getComputedStyle(element).getPropertyValue("--background").trim(),
        ),
    ).toBe("oklch(1 0 0)");
    expect(
        await page.locator("#dark-inside-light").evaluate((element) =>
            getComputedStyle(element).getPropertyValue("--background").trim(),
        ),
    ).toBe("oklch(0.145 0 0)");
});

test("the CSS root scheme remains authoritative over standalone metadata", async ({ page }) => {
    const tokens = await readFile("resources/css/tokens.css", "utf8");
    await page.emulateMedia({ colorScheme: "light" });
    await page.setContent(`
        <meta name="color-scheme" content="dark">
        <style>${tokens}</style>
        <input id="date" type="date">
    `);

    await expect(page.locator("html")).toHaveCSS("color-scheme", "light");
    await expect(page.locator("#date")).toHaveCSS("color-scheme", "light");
});

test("color scheme transitions respect the reduced motion preference", async ({ page }) => {
    const server = createServer((_request, response) => {
        response.writeHead(200, {
            "cache-control": "no-store",
            "content-type": "text/html; charset=utf-8",
        });
        response.end(`
            <!doctype html>
            <html>
                <body>
                    <button
                        id="toggle"
                        data-controller="color-scheme"
                        data-action="color-scheme#toggle"
                        data-color-scheme-view-transition-value="true"
                    >Toggle scheme</button>
                </body>
            </html>
        `);
    });
    await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
    const origin = `http://127.0.0.1:${server.address().port}`;

    try {
        await page.emulateMedia({ reducedMotion: "reduce" });
        await page.addInitScript(() => {
            window.viewTransitionCount = 0;
            const native = document.startViewTransition?.bind(document);

            document.startViewTransition = (callback) => {
                window.viewTransitionCount++;

                window.lastViewTransition = native
                    ? native(callback)
                    : fallbackTransition(callback);

                return window.lastViewTransition;
            };

            function fallbackTransition(callback) {
                callback();

                return {
                    finished: Promise.resolve(),
                    ready: Promise.resolve(),
                    updateCallbackDone: Promise.resolve(),
                };
            }
        });
        await page.goto(origin);
        await page.addScriptTag({ path: "node_modules/@hotwired/stimulus/dist/stimulus.umd.js" });
        await page.addScriptTag({ content: await browserControllerScript() });
        await page.evaluate(() => {
            window.StimulusApplication = window.Stimulus.Application.start();
            window.StimulusApplication.register("color-scheme", window.ColorSchemeController);
        });

        const toggle = page.locator("#toggle");
        await expect.poll(async () => toggle.evaluate((element) =>
            Boolean(window.StimulusApplication.getControllerForElementAndIdentifier(element, "color-scheme")),
        )).toBe(true);

        await toggle.click();

        await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
        expect(await page.evaluate(() => window.viewTransitionCount)).toBe(0);

        await page.emulateMedia({ reducedMotion: "no-preference" });
        await toggle.click();

        await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
        expect(await page.evaluate(() => window.viewTransitionCount)).toBe(1);

        await page.evaluate(() => window.lastViewTransition.finished);
        await page.evaluate(async () => {
            window.viewTransitionCount = 0;
            const toggle = document.querySelector("#toggle");
            const controller = window.StimulusApplication.getControllerForElementAndIdentifier(toggle, "color-scheme");

            controller.dark();
            controller.light();

            await window.lastViewTransition.updateCallbackDone;
        });

        await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
        await expect(page.locator("html")).toHaveAttribute("data-color-scheme-mode", "light");
        expect(await page.evaluate(() => window.localStorage.getItem("hotwire.colorScheme"))).toBe("light");
        expect(await page.evaluate(() => window.viewTransitionCount)).toBe(1);
    } finally {
        await new Promise((resolve) => server.close(resolve));
    }
});

test("silences colour transitions while the scheme swap runs", async ({ page }) => {
    const structural = await readFile("resources/css/structural.css", "utf8");
    const server = createServer((_request, response) => {
        response.writeHead(200, {
            "cache-control": "no-store",
            "content-type": "text/html; charset=utf-8",
        });
        response.end(`
            <!doctype html>
            <html>
                <head>
                    <style>${structural}</style>
                    <style>
                        #field { background: #ffffff; transition: background-color 150ms linear; }
                        html[data-theme="dark"] #field { background: #101010; }
                    </style>
                </head>
                <body>
                    <input id="field">
                    <button
                        id="toggle"
                        data-controller="color-scheme"
                        data-action="color-scheme#toggle"
                        data-color-scheme-view-transition-value="true"
                    >Toggle scheme</button>
                </body>
            </html>
        `);
    });
    await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
    const origin = `http://127.0.0.1:${server.address().port}`;

    try {
        await page.emulateMedia({ reducedMotion: "no-preference" });
        await page.goto(origin);
        await page.addScriptTag({ path: "node_modules/@hotwired/stimulus/dist/stimulus.umd.js" });
        await page.addScriptTag({ content: await browserControllerScript() });
        await page.evaluate(() => {
            window.StimulusApplication = window.Stimulus.Application.start();
            window.StimulusApplication.register("color-scheme", window.ColorSchemeController);
        });

        const seen = await page.evaluate(async () => {
            const field = document.getElementById("field");
            const samples = [];
            const started = performance.now();

            document.getElementById("toggle").click();
            await new Promise((resolve) => {
                const tick = () => {
                    samples.push(getComputedStyle(field).backgroundColor);
                    if (performance.now() - started < 700) requestAnimationFrame(tick);
                    else resolve();
                };
                requestAnimationFrame(tick);
            });

            return {
                colours: [...new Set(samples)].length,
                marker: document.documentElement.hasAttribute("data-color-scheme-transitioning"),
            };
        });

        // Two values is the swap itself. Anything more is the field animating its own colour under
        // the crossfade, on a timeline of its own.
        expect(seen.colours).toBeLessThanOrEqual(2);
        expect(seen.marker).toBe(false);
    } finally {
        await new Promise((resolve) => server.close(resolve));
    }
});

test("a skipped transition does not surface as an unhandled rejection", async ({ page }) => {
    const server = createServer((_request, response) => {
        response.writeHead(200, { "cache-control": "no-store", "content-type": "text/html; charset=utf-8" });
        response.end(`
            <!doctype html>
            <html>
                <body>
                    <button
                        id="toggle"
                        data-controller="color-scheme"
                        data-action="color-scheme#toggle"
                        data-color-scheme-view-transition-value="true"
                    >Toggle scheme</button>
                </body>
            </html>
        `);
    });
    await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
    const origin = `http://127.0.0.1:${server.address().port}`;

    try {
        await page.emulateMedia({ reducedMotion: "no-preference" });
        await page.goto(origin);
        await page.addScriptTag({ path: "node_modules/@hotwired/stimulus/dist/stimulus.umd.js" });
        await page.addScriptTag({ content: await browserControllerScript() });
        await page.evaluate(() => {
            window.StimulusApplication = window.Stimulus.Application.start();
            window.StimulusApplication.register("color-scheme", window.ColorSchemeController);
        });

        const seen = await page.evaluate(async () => {
            const rejections = [];
            window.addEventListener("unhandledrejection", (event) => rejections.push(String(event.reason?.name)));

            const native = document.startViewTransition.bind(document);
            document.startViewTransition = (callback) => {
                const transition = native(callback);
                transition.skipTransition();

                return transition;
            };

            document.getElementById("toggle").click();
            await new Promise((resolve) => setTimeout(resolve, 600));

            return {
                rejections,
                marker: document.documentElement.hasAttribute("data-color-scheme-transitioning"),
            };
        });

        // A transition can be skipped by another one starting, or by the page being hidden. Its
        // promise rejects, which is routine here and must not reach the console.
        expect(seen.rejections).toEqual([]);
        expect(seen.marker).toBe(false);
    } finally {
        await new Promise((resolve) => server.close(resolve));
    }
});

async function browserControllerScript() {
    const source = await readFile("resources/js/controllers/color_scheme_controller.js", "utf8");

    return source
        .replace('import { Controller } from "@hotwired/stimulus";', "const { Controller } = window.Stimulus;")
        .replace("export default class extends Controller", "class ColorSchemeController extends Controller")
        .concat("\nwindow.ColorSchemeController = ColorSchemeController;\n");
}
