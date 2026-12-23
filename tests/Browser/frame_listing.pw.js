import { expect, test } from "@playwright/test";
import { execFileSync } from "node:child_process";
import { createServer } from "node:http";

let bundle;
let server;
let origin;

test.beforeAll(async () => {
    bundle = execFileSync("bun", ["build", "tests/Browser/fixtures/frame_listing.js", "--target=browser", "--format=iife"]).toString();
    server = createServer((request, response) => {
        const url = new URL(request.url, "http://localhost");
        if (url.pathname === "/bundle.js") {
            response.writeHead(200, { "content-type": "text/javascript" });
            response.end(bundle);

            return;
        }
        if (url.pathname !== "/search") {
            response.writeHead(404);
            response.end();

            return;
        }

        // Slow enough for the loading mark to be observed.
        setTimeout(() => {
            response.writeHead(200, { "cache-control": "no-store", "content-type": "text/html; charset=utf-8" });
            response.end(page(url, request.headers["turbo-frame"]));
        }, 250);
    });
    await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
    origin = `http://127.0.0.1:${server.address().port}`;
});

test.afterAll(async () => {
    await new Promise((resolve) => server.close(resolve));
});

test.beforeEach(async ({ page: browserPage }) => {
    await browserPage.setViewportSize({ width: 800, height: 600 });
});

test("a filter that applies as you type keeps the focus and the scroll, and marks loading once", async ({ page: browserPage }) => {
    await browserPage.goto(`${origin}/search`);
    await expect(browserPage.locator("#results")).toHaveAttribute("data-controller", /turbo--loading-state/);
    await browserPage.evaluate(() => {
        window.loadingMarks = [];
        new MutationObserver(() => {
            window.loadingMarks.push(document.getElementById("results").hasAttribute("data-loading"));
        }).observe(document.getElementById("results"), { attributeFilter: ["data-loading"] });
    });
    await browserPage.evaluate(() => window.scrollTo(0, 300));

    await browserPage.locator("#q").fill("house");
    await browserPage.locator("#q").evaluate((input) => input.form.requestSubmit());

    await expect(browserPage.locator("#results")).toHaveAttribute("data-loading", "");
    await expect(browserPage.locator("#summary")).toHaveText("Results for house, page 1");
    await expect(browserPage.locator("#results")).not.toHaveAttribute("data-loading");
    await expect(browserPage.locator("#q")).toBeFocused();
    expect(await browserPage.evaluate(() => window.scrollY)).toBe(300);
    expect(await browserPage.evaluate(() => window.loadingMarks)).toEqual([true, false]);
    expect(browserPage.url()).toBe(`${origin}/search?q=house`);
});

test("a radio keeps the focus by name and value", async ({ page: browserPage }) => {
    await browserPage.goto(`${origin}/search`);
    await expect(browserPage.locator("#results")).toHaveAttribute("data-controller", /turbo--keep-focus/);

    await browserPage.locator('input[name="kind"][value="flat"]').check();

    await expect(browserPage.locator("#summary")).toHaveText("Results for flat, page 1");
    await expect(browserPage.locator('input[name="kind"][value="flat"]')).toBeFocused();
});

test("a pagination link brings the list's heading under the sticky header and focuses it", async ({ page: browserPage }) => {
    await browserPage.goto(`${origin}/search`);
    await expect(browserPage.locator("#results")).toHaveAttribute("data-controller", /turbo--scroll-top/);
    await browserPage.locator("#next").scrollIntoViewIfNeeded();

    await browserPage.locator("#next").click();

    await expect(browserPage.locator("#summary")).toHaveText("Results for all, page 2");
    await expect(browserPage.locator("h1")).toBeFocused();
    const top = await browserPage.locator("h1").evaluate((heading) => heading.getBoundingClientRect().top);
    expect(Math.round(top)).toBe(60);
    expect(browserPage.url()).toBe(`${origin}/search?page=2`);
});

test("a field keeps the focus when the frame response gives its form another id", async ({ page: browserPage }) => {
    await browserPage.goto(`${origin}/search`);
    await expect(browserPage.locator("#results")).toHaveAttribute("data-controller", /turbo--keep-focus/);
    await browserPage.locator("#hw-form-page-1-city").fill("Lisbon");

    await browserPage.keyboard.press("Enter");

    await expect(browserPage.locator("#hw-form-frame-results-1-city")).toBeFocused();
    await expect(browserPage.locator("#hw-form-frame-results-1-city")).toHaveValue("Lisbon");
});

function page(url, frame) {
    // The ids <hw:form> generates for a full page and for a frame response.
    const formId = frame ? `hw-form-frame-${frame}-1` : "hw-form-page-1";
    const query = url.searchParams.get("q") || url.searchParams.get("kind") || "all";
    const pageNumber = Number(url.searchParams.get("page") ?? 1);
    const kind = url.searchParams.get("kind");

    return `<!doctype html>
<html>
<head><meta charset="utf-8"><script src="/bundle.js" defer></script></head>
<body style="margin: 0">
    <header style="position: sticky; top: 0; height: 60px; background: white; z-index: 1">Header</header>
    <div style="height: 400px">Intro</div>
    <turbo-frame
        id="results"
        data-turbo-action="advance"
        data-controller="turbo--keep-focus turbo--scroll-top turbo--loading-state"
        data-turbo--scroll-top-selector-value="h1"
    >
        <form action="/search" method="get">
            <input id="q" name="q" value="${url.searchParams.get("q") ?? ""}">
            <label><input type="radio" name="kind" value="house" ${kind === "house" ? "checked" : ""} onchange="this.form.requestSubmit()"> House</label>
            <label><input type="radio" name="kind" value="flat" ${kind === "flat" ? "checked" : ""} onchange="this.form.requestSubmit()"> Flat</label>
        </form>
        <form id="${formId}" action="/search" method="get">
            <input id="${formId}-city" name="city" value="${url.searchParams.get("city") ?? ""}">
        </form>
        <h1 style="scroll-margin-top: 60px">Properties</h1>
        <p id="summary">Results for ${query}, page ${pageNumber}</p>
        <div style="height: 1500px">List</div>
        <a id="next" href="/search?page=${pageNumber + 1}">Next</a>
    </turbo-frame>
</body>
</html>`;
}

test("a frame request answered with an empty error stops marking the frame as loading", async ({ page: browserPage }) => {
    const frame = browserPage.locator("turbo-frame#results");
    await browserPage.goto(`${origin}/search`);
    await expect(frame).toHaveAttribute("data-controller", /turbo--loading-state/);

    await browserPage.evaluate(() => {
        window.loadingMarks = [];
        new MutationObserver(() => window.loadingMarks.push(document.getElementById("results").hasAttribute("data-loading")))
            .observe(document.getElementById("results"), { attributes: true, attributeFilter: ["data-loading"] });
        document.getElementById("results").src = "/missing";
    });

    await expect.poll(() => browserPage.evaluate(() => window.loadingMarks)).toEqual([true, false]);
    await expect(frame).not.toHaveAttribute("data-loading");
});
