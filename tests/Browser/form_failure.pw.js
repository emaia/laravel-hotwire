import { expect, test } from "@playwright/test";
import { execFileSync } from "node:child_process";
import { createServer } from "node:http";
import { compileCssFixture, packageSourceEntrypoint } from "../../scripts/css_build_contract.js";

let bundle;
let css;
let notice;
let toaster;
let server;
let origin;

test.beforeAll(async () => {
    bundle = execFileSync("bun", ["build", "tests/Browser/fixtures/form_failure.js", "--target=browser", "--format=iife"]).toString();
    css = await compileCssFixture(packageSourceEntrypoint("../../vendor/emaia/laravel-hotwire/resources/css/presets/nova.css"));
    [notice, toaster] = execFileSync(process.env.PHP_BINARY ?? "php", ["tests/Browser/fixtures/render_form_failure.php"]).toString().split("<!--split-->");
    server = createServer((request, response) => {
        const url = new URL(request.url, "http://localhost");
        const send = (status, type, body, headers = {}) => {
            response.writeHead(status, { "content-type": type, "cache-control": "no-store", ...headers });
            response.end(body);
        };

        if (url.pathname === "/bundle.js") return send(200, "text/javascript", bundle);
        if (url.pathname === "/styles.css") return send(200, "text/css", css);
        if (request.method !== "POST") return send(200, "text/html; charset=utf-8", page({ toaster: url.pathname === "/toaster" }));

        request.resume();
        request.on("end", () => {
            const outcome = url.searchParams.get("outcome");
            if (outcome === "network") return request.socket.destroy();
            if (outcome === "gateway") return send(502, "text/plain", "");
            if (outcome === "error-page") return send(500, "text/html; charset=utf-8", "<!doctype html><title>Error</title><h1>Server Error</h1>");
            if (outcome === "slow") return setTimeout(() => send(303, "text/plain", "", { location: "/" }), 400);

            return send(303, "text/plain", "", { location: "/" });
        });
    });
    await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
    origin = `http://127.0.0.1:${server.address().port}`;
});

test.afterAll(async () => {
    await new Promise((resolve) => server.close(resolve));
});

function page({ toaster: withToaster = false } = {}) {
    return `<!doctype html>
<html>
<head><meta charset="utf-8"><link rel="stylesheet" href="/styles.css"><script src="/bundle.js" defer></script></head>
<body>
    <form id="contact" method="post" action="/?outcome=network">
        <input name="message" aria-label="Message">
        ${notice}
        <button type="submit">Send</button>
    </form>
    <form id="plain" method="post" action="/?outcome=network"><button type="submit">Send plain</button></form>
    ${withToaster ? toaster : ""}
    <turbo-frame id="editor"><p>Editor</p></turbo-frame>
    <form id="frame-form" method="post" action="/?outcome=error-page" data-turbo-frame="editor">
        ${notice}
        <button type="submit">Save in frame</button>
    </form>
</body>
</html>`;
}

const sendWith = async (page, outcome) => {
    await page.locator("#contact").evaluate((form, value) => (form.action = `/?outcome=${value}`), outcome);
    await page.getByRole("button", { name: "Send", exact: true }).click();
};

test("shows the notice when the request never gets an answer, and hides it on the next send", async ({ page }) => {
    await page.goto(origin);
    const alert = page.locator("#contact").getByRole("alert");
    await expect(alert).toBeHidden();

    await sendWith(page, "network");
    await expect(alert).toBeVisible();
    await expect(alert).toContainText("Could not send");
    await expect(page.getByRole("button", { name: "Send", exact: true })).toBeEnabled();

    await page.route(`${origin}/?outcome=gateway`, async (route) => {
        await new Promise((resolve) => setTimeout(resolve, 300));
        await route.continue();
    });
    await sendWith(page, "gateway");
    await expect(alert).toBeHidden();
    await expect(alert).toBeVisible();
});

test("stays hidden after a successful send", async ({ page }) => {
    await page.goto(origin);
    const followed = page.waitForResponse((response) => response.request().method() === "GET" && response.url() === `${origin}/`);
    await sendWith(page, "ok");
    await followed;

    await expect(page.locator("#contact").getByRole("alert")).toBeHidden();
});

test("leaves the server's error page to Turbo", async ({ page }) => {
    await page.goto(origin);
    await sendWith(page, "error-page");

    await expect(page.getByRole("heading", { name: "Server Error" })).toBeVisible();
});

test("does not count a submission that a newer one cancelled", async ({ page }) => {
    await page.goto(origin);
    await page.evaluate(() => {
        window.failures = 0;
        document.addEventListener("submit-failure:failed", () => window.failures++);
        const form = document.getElementById("contact");
        form.action = "/?outcome=slow";
        form.requestSubmit();
        setTimeout(() => form.requestSubmit(), 100);
    });

    await page.waitForResponse((response) => response.request().method() === "GET" && response.url() === `${origin}/`);
    expect(await page.evaluate(() => window.failures)).toBe(0);
    await expect(page.locator("#contact").getByRole("alert")).toBeHidden();
});

test("shows the notice when an error page for a form that targets a frame has no frame", async ({ page }) => {
    await page.goto(origin);

    await page.getByRole("button", { name: "Save in frame" }).click();

    await expect(page.locator("#frame-form").getByRole("alert")).toBeVisible();
    await expect(page.getByRole("heading", { name: "Server Error" })).toHaveCount(0);
});

test("the layout's toaster reports a failure for a form without a notice of its own, once", async ({ page }) => {
    await page.goto(`${origin}/toaster`);

    await page.getByRole("button", { name: "Send plain" }).click();

    await expect(page.locator('[data-slot="toast"]')).toHaveCount(1);
    await expect(page.locator('[data-slot="toast"]')).toContainText("Could not send");
    await expect(page.locator('[data-slot="toast"]')).toContainText("Check your connection and try again.");

    await sendWith(page, "network");
    await expect(page.locator("#contact").getByRole("alert")).toBeVisible();
    await expect(page.locator('[data-slot="toast"]')).toHaveCount(1);
});
