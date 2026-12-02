import { expect, test as base } from "@playwright/test";
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";

const families = ["modal", "sheet", "drawer"];
const vendor = {
    "/vendor/stimulus.js": "node_modules/@hotwired/stimulus/dist/stimulus.js",
    "/vendor/turbo.js": "node_modules/@hotwired/turbo/dist/turbo.es2017-esm.js",
};

const app = `
    import "@hotwired/turbo";
    import { Application } from "@hotwired/stimulus";
    import ModalController from "/controllers/modal_controller.js";
    import SheetController from "/controllers/sheet_controller.js";
    import DrawerController from "/controllers/drawer_controller.js";
    import UnsavedChangesController from "/controllers/unsaved_changes_controller.js";

    window.Stimulus = Application.start();
    window.Stimulus.register("modal", ModalController);
    window.Stimulus.register("sheet", SheetController);
    window.Stimulus.register("drawer", DrawerController);
    window.Stimulus.register("unsaved-changes", UnsavedChangesController);
`;

// Count the window listeners a leaked controller would keep intercepting visits with, and the refresh morphs that
// arrive while a closing overlay instance is still in the document.
const probe = `
    window.morphsWhileClosing = 0;
    document.addEventListener("turbo:before-render", (event) => {
        if (event.detail.renderMethod === "morph" && document.querySelector("[data-hotwire-overlay-instance]")) {
            window.morphsWhileClosing++;
        }
    });
    window.beforeVisitListeners = new Set();
    const add = window.addEventListener;
    const remove = window.removeEventListener;
    window.addEventListener = function (type, listener, options) {
        if (type === "turbo:before-visit") window.beforeVisitListeners.add(listener);
        return add.call(this, type, listener, options);
    };
    window.removeEventListener = function (type, listener, options) {
        if (type === "turbo:before-visit") window.beforeVisitListeners.delete(listener);
        return remove.call(this, type, listener, options);
    };
`;

function layout(body) {
    return `<!doctype html><html><head>
        <meta name="turbo-refresh-method" content="morph">
        <script type="importmap">{"imports":{"@hotwired/stimulus":"/vendor/stimulus.js","@hotwired/turbo":"/vendor/turbo.js"}}</script>
        <script>${probe}</script>
        <script type="module" src="/app.js"></script>
        <style>
            [data-state="closed"] [data-overlay-motion] { opacity: 0; transition: opacity 1s; }
        </style>
    </head><body>${body}</body></html>`;
}

function host(family, id) {
    return `<div id="${id}" data-controller="${family}" data-hotwire-overlay-host="editor">
        <div data-${family}-target="modal" data-state="closed" data-motion="default" role="dialog" tabindex="-1" hidden inert>
            <div data-${family}-target="backdrop" data-overlay-motion></div>
            <div data-${family}-target="dialog" data-overlay-motion>
                <turbo-frame id="editor" data-${family}-target="dynamicContent" data-${family}-frame-owner="${id}"></turbo-frame>
            </div>
        </div>
    </div>`;
}

function editor(family, frameId, origin, failed) {
    return `<turbo-frame id="${frameId}">
        <div data-editor>
            <form id="review-form" data-controller="unsaved-changes" method="post" action="/review">
                <input type="hidden" name="_turbo_frame_src" value="${origin}/review${failed ? "?failed=1" : ""}">
                <label>Reason <textarea name="reason" required></textarea></label>
                ${failed ? '<p role="alert">Reason was rejected.</p>' : ""}
                <button type="button" data-action="${family}#close">Cancel</button>
                <button>Save</button>
            </form>
        </div>
    </turbo-frame>`;
}

const test = base.extend({
    scenario: [{ family: "modal", hostId: "kept" }, { option: true }],
    origin: async ({ scenario }, use) => {
        let revisions = 0;
        let renders = 0;
        let origin;
        const server = createServer(async (request, response) => {
            const url = new URL(request.url, "http://localhost");
            if (url.pathname === "/app.js" || vendor[url.pathname] || url.pathname.startsWith("/controllers/")) {
                response.setHeader("content-type", "text/javascript");
                if (url.pathname === "/app.js") return response.end(app);
                const path = vendor[url.pathname] ?? `resources/js/controllers/${url.pathname.slice(13)}`;
                return response.end(await readFile(path, "utf8"));
            }

            response.setHeader("content-type", "text/html");
            if (url.pathname === "/detail") {
                renders++;
                // A host whose id moves between renders is replaced by the morph instead of updated.
                const id = scenario.hostId === "replaced" ? `editor-host-${renders}` : "editor-host";
                return response.end(
                    layout(`
                        <a id="back" href="/list">Back to list</a>
                        <p id="revisions">Revisions: ${revisions}</p>
                        <a id="review" href="/review" data-turbo-frame="editor">Review</a>
                        ${host(scenario.family, id)}
                    `),
                );
            }
            if (url.pathname === "/review" && request.method === "GET") {
                return response.end(
                    editor(scenario.family, request.headers["turbo-frame"], origin, url.searchParams.has("failed")),
                );
            }
            if (url.pathname === "/review") {
                let body = "";
                for await (const chunk of request) body += chunk;
                if (new URLSearchParams(body).get("reason") === "invalid") {
                    // Laravel sends a failed FormRequest back to the frame source with 303.
                    response.writeHead(303, { location: "/review?failed=1" });
                    return response.end();
                }
                revisions++;
                response.writeHead(200, { "content-type": "text/vnd.turbo-stream.html" });
                return response.end(
                    `<turbo-stream action="hotwire-overlay-close" target="${request.headers["x-hotwire-overlay-origin"]}"></turbo-stream>` +
                        '<turbo-stream action="refresh" method="morph"></turbo-stream>',
                );
            }
            response.end(layout('<h1>List</h1><a id="open" href="/detail">Detail</a>'));
        });
        await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
        origin = `http://127.0.0.1:${server.address().port}`;
        try {
            await use(origin);
        } finally {
            server.closeAllConnections();
            await new Promise((resolve) => server.close(resolve));
        }
    },
    dialogs: async ({ page }, use) => {
        const dialogs = [];
        page.on("dialog", (dialog) => {
            dialogs.push(dialog.message());
            void dialog.dismiss();
        });
        await use(dialogs);
    },
});

async function visitDetail(page, origin) {
    await page.goto(`${origin}/list`);
    await expect.poll(() => page.evaluate(() => Boolean(window.Stimulus))).toBe(true);
    await page.locator("#open").click();
    await expect(page.locator("#revisions")).toBeVisible();
}

async function openEditor(page) {
    await page.locator("#review").click();
    await expect(page.locator("#review-form")).toBeVisible();
}

async function save(page, reason) {
    await page.getByLabel("Reason").fill(reason);
    await page.getByRole("button", { name: "Save" }).click();
}

async function reviewWithRejection(page) {
    const revisions = await page.locator("#revisions").textContent();
    await openEditor(page);
    await save(page, "invalid");
    await expect(page.getByRole("alert")).toHaveText("Reason was rejected.");
    await save(page, "Corrected");
    await expect(page.locator("#revisions")).not.toHaveText(revisions);
    await expect(page.locator("#review-form")).toHaveCount(0);
}

function guards(page) {
    return page.evaluate(() => ({
        controllers: window.Stimulus.controllers.filter((controller) => controller.identifier === "unsaved-changes")
            .length,
        listeners: window.beforeVisitListeners.size,
    }));
}

async function expectGuardBlocksNavigation(page, dialogs) {
    const count = dialogs.length;
    await page.locator("#back").click();
    await expect.poll(() => dialogs.length).toBe(count + 1);
    await expect(page.locator("#revisions")).toBeVisible();
}

for (const viewport of [
    { name: "desktop", use: {} },
    { name: "mobile", use: { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true } },
]) {
    for (const family of families) {
        for (const hostId of ["kept", "replaced"]) {
            test.describe(`${family} with a ${hostId} host on ${viewport.name}`, () => {
                test.use({ ...viewport.use, scenario: { family, hostId } });

                test("releases a saved form once a morph closes the overlay", async ({ page, origin, dialogs }) => {
                    await visitDetail(page, origin);

                    await reviewWithRejection(page);
                    await reviewWithRejection(page);

                    expect(await page.evaluate(() => window.morphsWhileClosing)).toBe(2);
                    expect(await guards(page)).toEqual({ controllers: 0, listeners: 0 });
                    await page.locator("#back").click();
                    await expect(page.getByRole("heading", { name: "List" })).toBeVisible();
                    expect(dialogs).toEqual([]);
                });
            });
        }
    }
}

for (const family of families) {
    test.describe(`${family} drafts`, () => {
        test.use({ scenario: { family, hostId: "replaced" } });

        test("stay protected until saved and again after reopening", async ({ page, origin, dialogs }) => {
            await visitDetail(page, origin);
            await openEditor(page);
            await page.getByLabel("Reason").fill("Draft");
            await expectGuardBlocksNavigation(page, dialogs);

            await save(page, "invalid");
            await expect(page.getByRole("alert")).toHaveText("Reason was rejected.");
            await page.getByLabel("Reason").fill("Draft after rejection");
            await expectGuardBlocksNavigation(page, dialogs);

            await save(page, "Saved");
            await expect(page.locator("#review-form")).toHaveCount(0);
            await openEditor(page);
            await page.getByLabel("Reason").fill("Later draft");
            await expectGuardBlocksNavigation(page, dialogs);
            expect(await guards(page)).toEqual({ controllers: 1, listeners: 1 });
        });

        test("are released when the overlay is cancelled", async ({ page, origin, dialogs }) => {
            await visitDetail(page, origin);
            await openEditor(page);
            await page.getByLabel("Reason").fill("Discarded draft");
            await page.getByRole("button", { name: "Cancel" }).click();
            await expect(page.locator("#review-form")).toHaveCount(0);

            expect(await guards(page)).toEqual({ controllers: 0, listeners: 0 });
            await page.locator("#back").click();
            await expect(page.getByRole("heading", { name: "List" })).toBeVisible();
            expect(dialogs).toEqual([]);
        });
    });
}
