import { expect, test } from "@playwright/test";
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";

// "turbo" is the pinned build the package installs; "turbo-published" is the latest npm release apps may still use.
for (const turbo of ["turbo", "turbo-published"]) {
    test.describe(`with ${turbo}`, () => {
        let server;

        test.beforeEach(async ({ page }) => {
            server = await startServer();
            await page.goto(`${server.origin}/host`);
            await page.addScriptTag({ path: `node_modules/@hotwired/${turbo}/dist/turbo.es2017-umd.js` });
            await page.addScriptTag({ path: "node_modules/@hotwired/stimulus/dist/stimulus.umd.js" });
            await page.addScriptTag({ content: await browserControllerScript() });
            await page.evaluate(() => {
                window.StimulusApplication = window.Stimulus.Application.start();
                window.StimulusApplication.register("turbo--progress", window.TurboProgressController);
            });
            await page.waitForFunction(() =>
                window.StimulusApplication.getControllerForElementAndIdentifier(document.body, "turbo--progress")
            );
        });

        test.afterEach(async () => {
            await server.close();
        });

        test("keeps the progress bar hidden while hovering prefetches a page", async ({ page }) => {
            const prefetch = server.nextRequest("/elsewhere");
            await page.getByRole("link", { name: "Elsewhere" }).hover();
            const prefetchRequest = await prefetch;

            expect(prefetchRequest.headers["x-sec-purpose"]).toBe("prefetch");
            await expect(progressBar(page)).not.toBeAttached();

            await respondAndWaitForTurbo(page, prefetchRequest, htmlDocument("Elsewhere page"));

            await expect(progressBar(page)).not.toBeAttached();
            expect(page.url()).toBe(`${server.origin}/host`);
        });

        test("shows the progress bar when a click adopts a pending prefetch", async ({ page }) => {
            const frame = page.locator("turbo-frame#panel");
            const prefetch = server.nextRequest("/panel/next");
            await frame.getByRole("link", { name: "Next panel" }).hover();
            const prefetchRequest = await prefetch;

            await expect(progressBar(page)).not.toBeAttached();

            await frame.getByRole("link", { name: "Next panel" }).click();
            await expect(progressBar(page)).toBeAttached();

            prefetchRequest.respond(panel("Next panel loaded"));

            await expect(frame).toContainText("Next panel loaded");
            await expect(progressBar(page)).not.toBeAttached();
            expect(server.requestCount("/panel/next")).toBe(1);
        });

        test("shows the progress bar during a frame form submission", async ({ page }) => {
            const frame = page.locator("turbo-frame#panel");
            const submission = server.nextRequest("/panel/save", "POST");
            await frame.getByRole("button", { name: "Save" }).click();
            const submissionRequest = await submission;

            await expect(progressBar(page)).toBeAttached();

            submissionRequest.respond(panel("Saved"));

            await expect(frame).toContainText("Saved");
            await expect(progressBar(page)).not.toBeAttached();
        });

        test("a prefetch during an active frame request leaves its progress bar alone", async ({ page }) => {
            const frame = page.locator("turbo-frame#panel");
            const navigation = server.nextRequest("/panel/slow");
            await frame.getByRole("link", { name: "Slow panel" }).click();
            const navigationRequest = await navigation;

            await expect(progressBar(page)).toBeAttached();

            const prefetch = server.nextRequest("/elsewhere");
            await page.getByRole("link", { name: "Elsewhere" }).hover();
            const prefetchRequest = await prefetch;
            await respondAndWaitForTurbo(page, prefetchRequest, htmlDocument("Elsewhere page"));

            await expect(progressBar(page)).toBeAttached();

            navigationRequest.respond(panel("Slow panel loaded"));

            await expect(frame).toContainText("Slow panel loaded");
            await expect(progressBar(page)).not.toBeAttached();
        });
    });
}

/** Release a held response and wait until Turbo has received it, since prefetches render nothing to wait for. */
async function respondAndWaitForTurbo(page, heldRequest, body) {
    await page.evaluate(() => {
        window.turboFetchResponse = new Promise((resolve) =>
            document.addEventListener("turbo:before-fetch-response", () => resolve(), { once: true })
        );
    });
    heldRequest.respond(body);
    await page.evaluate(() => window.turboFetchResponse);
}

function progressBar(page) {
    return page.locator(".turbo-progress-bar");
}

/** Serve the host page immediately and hold every other response until the test releases it. */
async function startServer() {
    const waiting = [];
    const pending = [];
    const counts = new Map();

    const http = createServer((request, response) => {
        const { pathname } = new URL(request.url, "http://localhost");

        if (pathname === "/host") {
            html(response, hostPage());

            return;
        }

        counts.set(pathname, (counts.get(pathname) ?? 0) + 1);

        const held = {
            method: request.method,
            pathname,
            headers: request.headers,
            respond: (body) => html(response, body),
        };
        const index = waiting.findIndex((waiter) => waiter.matches(held));

        if (index === -1) {
            pending.push(held);
        } else {
            waiting.splice(index, 1)[0].resolve(held);
        }
    });

    await new Promise((resolve) => http.listen(0, "127.0.0.1", resolve));

    return {
        origin: `http://127.0.0.1:${http.address().port}`,
        nextRequest(pathname, method = "GET") {
            const matches = (held) => held.pathname === pathname && held.method === method;
            const index = pending.findIndex(matches);

            if (index !== -1) {
                return Promise.resolve(pending.splice(index, 1)[0]);
            }

            return new Promise((resolve) => waiting.push({ matches, resolve }));
        },
        requestCount: (pathname) => counts.get(pathname) ?? 0,
        close: () => {
            http.closeAllConnections();

            return new Promise((resolve) => http.close(resolve));
        },
    };
}

function html(response, body) {
    response.writeHead(200, {
        "cache-control": "no-store",
        "content-type": "text/html; charset=utf-8",
    });
    response.end(body);
}

function hostPage() {
    return htmlDocument(`
        <h1>Host</h1>
        <a href="/elsewhere">Elsewhere</a>
        <turbo-frame id="panel">
            <a href="/panel/next">Next panel</a>
            <a href="/panel/slow" data-turbo-prefetch="false">Slow panel</a>
            <form method="post" action="/panel/save">
                <button type="submit">Save</button>
            </form>
        </turbo-frame>
    `);
}

function panel(text) {
    return htmlDocument(`<turbo-frame id="panel"><p>${text}</p></turbo-frame>`);
}

function htmlDocument(body) {
    return `<!doctype html><html><body data-controller="turbo--progress">${body}</body></html>`;
}

async function browserControllerScript() {
    const source = await readFile("resources/js/controllers/turbo/progress_controller.js", "utf8");

    return `(() => {
        ${source
            .replace('import * as Turbo from "@hotwired/turbo";', "const Turbo = window.Turbo;")
            .replace('import { Controller } from "@hotwired/stimulus";', "const { Controller } = window.Stimulus;")
            .replace("export default class extends Controller", "class TurboProgressController extends Controller")}
        window.TurboProgressController = TurboProgressController;
    })();`;
}
