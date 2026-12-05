import { expect, test } from "@playwright/test";
import { execFileSync } from "node:child_process";
import { compileCssFixture, packageSourceEntrypoint } from "../../scripts/css_build_contract.js";

const url = "http://lazy-image.test";
const loading = '[data-slot="lazy-image-loading"]';
const unavailable = '[data-slot="lazy-image-unavailable"]';
const image = '[data-slot="lazy-image-image"]';
const picture = (width, height) => ({
    contentType: "image/svg+xml",
    headers: { "Cache-Control": "no-store" },
    body: `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}"><rect width="100%" height="100%" fill="green"/></svg>`,
});
let css;
let bundle;

test.beforeAll(async () => {
    bundle = execFileSync("bun", [
        "build", "tests/Browser/fixtures/lazy_image.js", "--target=browser", "--format=iife",
    ]).toString();
    css = await compileCssFixture(
        packageSourceEntrypoint("../../vendor/emaia/laravel-hotwire/resources/css/presets/nova.css"),
    );
});

test("promotes the decoded no-store thumbnail without changing the gallery selection, zoom or focus", async ({ page }) => {
    const response = hold();
    let thumbnailRequests = 0;
    let originalRequests = 0;
    await page.route(`${url}/miniature.svg`, async (route) => {
        thumbnailRequests++;
        await response.promise;
        await route.fulfill(picture(80, 60));
    });
    await page.route(`${url}/*original.svg`, (route) => {
        originalRequests++;
        return route.fulfill(picture(1600, 1200));
    });
    const thumb = await setup(page, "gallery");
    const link = page.getByRole("link", { name: "Open first photo" });
    await expect(thumb.locator(loading)).toBeVisible();
    await expect(thumb.locator(image)).not.toHaveAttribute("src");
    const pendingBox = await thumb.boundingBox();
    expect(pendingBox).toMatchObject({ width: 160, height: 120 });
    expect(originalRequests).toBe(0);

    await link.click();
    const dialog = page.getByRole("dialog", { name: "Photos" });
    const zoom = dialog.getByRole("button", { name: "Zoom in", exact: true });
    await expect(zoom).toBeEnabled();
    await zoom.click();
    await expect(zoom).toBeFocused();
    const counter = dialog.locator('[data-slot="image-viewer-counter"]');
    const display = dialog.locator('[data-slot="image-viewer-image"]');
    const previousGeometry = await display.getAttribute("style");
    const openedRequests = originalRequests;
    await expect(counter).toHaveText("1 / 2");

    response.release();
    await expect(thumb).toHaveAttribute("data-state", "ready");
    await expect(thumb.locator(image)).toBeVisible();
    await expect(thumb.locator(image)).toHaveJSProperty("naturalWidth", 80);
    expect(await thumb.locator(image).boundingBox()).toMatchObject(pendingBox);
    await expect(zoom).toBeFocused();
    await expect(counter).toHaveText("1 / 2");
    await expect(display).toHaveAttribute("style", previousGeometry);
    expect(originalRequests).toBe(openedRequests);
    expect(thumbnailRequests).toBe(1);
    expect(await events(page)).toEqual([{ state: "ready", src: "/miniature.svg", displayed: true }]);

    await dialog.getByRole("button", { name: "Close", exact: true }).click();
    await expect(link).toBeFocused();
});

test("bounds the retries, replaces custom loading content and announces unavailability once", async ({ page }) => {
    const response = hold();
    let requests = 0;
    await page.route(`${url}/miniature.svg`, async (route) => {
        requests++;
        await response.promise;
        await route.fulfill({ status: 404, headers: { "Cache-Control": "no-store" } });
    });
    const thumb = await setup(page, "custom");
    await expect(thumb.getByText("Preparing thumbnail")).toBeVisible();
    await expect(thumb.locator('[data-slot="spinner"]')).toHaveCount(0);

    response.release();
    await expect(thumb).toHaveAttribute("data-state", "unavailable");
    await expect(thumb.locator(loading)).toBeHidden();
    await expect(thumb.getByText("Try again later")).toBeVisible();
    await expect(thumb.getByRole("status")).toHaveText("The thumbnail is unavailable");
    expect(requests).toBe(2);
    expect(await events(page)).toEqual([{ state: "unavailable", src: "/miniature.svg", reason: "attempts-exhausted" }]);
});

test("ends a stalled request at the deadline and keeps the terminal state on reconnect", async ({ page }) => {
    let requests = 0;
    await page.route(`${url}/miniature.svg`, () => { requests++; });
    const thumb = await setup(page, "timeout");
    await expect(thumb).toHaveAttribute("data-state", "unavailable");
    await expect(thumb.locator('[data-slot="spinner"]')).toBeHidden();
    await detach(page);
    await reattach(page);
    await expect(thumb.locator(unavailable)).toBeVisible();
    expect(requests).toBe(1);
    expect(await events(page)).toEqual([{ state: "unavailable", src: "/miniature.svg", reason: "timeout" }]);
});

test("ignores a superseded decode and preserves a ready image through same-source Turbo morphs", async ({ page }) => {
    await holdFirstDecode(page);
    await page.route(`${url}/miniature.svg`, (route) => route.fulfill(picture(80, 60)));
    let requests = 0;
    await page.route(`${url}/changed.svg`, (route) => {
        requests++;
        return route.fulfill(picture(100, 75));
    });
    const thumb = await setup(page);
    await expect.poll(() => page.evaluate(() => typeof window.finishOldDecode)).toBe("function");
    await morph(page, "/changed.svg", "New caption");
    await expect(thumb.locator(image)).toHaveAttribute("src", "/changed.svg");
    await expect(thumb.locator(image)).toHaveJSProperty("naturalWidth", 100);
    await page.evaluate(() => window.finishOldDecode());
    await morph(page, "/changed.svg", "Updated caption");
    await expect(thumb.locator(image)).toHaveAttribute("alt", "Updated caption");
    await expect(thumb.locator(image)).toHaveAttribute("src", "/changed.svg");
    expect(requests).toBe(1);
    expect(await events(page)).toEqual([{ state: "ready", src: "/changed.svg", displayed: true }]);
});

test("discarding an in-flight decode on disconnect allows a fresh run on reconnect", async ({ page }) => {
    await holdFirstDecode(page);
    await page.route(`${url}/miniature.svg`, (route) => route.fulfill(picture(80, 60)));
    const thumb = await setup(page, "fluid");
    await expect.poll(() => page.evaluate(() => typeof window.finishOldDecode)).toBe("function");
    await detach(page);
    await page.evaluate(() => window.finishOldDecode());
    expect(await events(page)).toEqual([]);
    await reattach(page);
    await expect(thumb.locator(image)).toBeVisible();
    expect(await thumb.locator(image).boundingBox()).toMatchObject({ width: 160, height: 120 });
    expect(await events(page)).toEqual([{ state: "ready", src: "/miniature.svg", displayed: true }]);
});

test("a same-source morph retries an unavailable thumbnail once the server can serve it", async ({ page }) => {
    let generated = false;
    await page.route(`${url}/miniature.svg`, (route) => generated
        ? route.fulfill(picture(80, 60))
        : route.fulfill({ status: 404, headers: { "Cache-Control": "no-store" } }));
    const thumb = await setup(page, "custom");
    await expect(thumb).toHaveAttribute("data-state", "unavailable");

    generated = true;
    await morph(page, "/miniature.svg", "First photo");
    await expect(thumb).toHaveAttribute("data-state", "ready");
    await expect(thumb.locator(image)).toBeVisible();
    await expect(thumb.getByRole("status")).toHaveText("");
    expect(await events(page)).toEqual([
        { state: "unavailable", src: "/miniature.svg", reason: "attempts-exhausted" },
        { state: "ready", src: "/miniature.svg", displayed: true },
    ]);
});

test("the viewer strip hides a pending thumbnail until the image is ready", async ({ page }) => {
    const response = hold();
    await page.route(`${url}/miniature.svg`, async (route) => {
        await response.promise;
        await route.fulfill(picture(80, 60));
    });
    await page.route(`${url}/*original.svg`, (route) => route.fulfill(picture(1600, 1200)));
    await setup(page, "strip");
    await page.getByRole("link", { name: "Open first photo" }).click();
    const pending = page.getByRole("dialog", { name: "Photos" }).locator('[data-slot="image-viewer-thumbnail-image"]').first();
    await expect(pending).not.toHaveAttribute("src");
    await expect(pending).toHaveCSS("visibility", "hidden");

    response.release();
    await expect(pending).toHaveAttribute("src", /\/miniature\.svg$/);
    await expect(pending).toHaveCSS("visibility", "visible");
});

test("a morph that renders the same source as ready checks it right away instead of waiting for the next attempt", async ({ page }) => {
    let requests = 0;
    await page.route(`${url}/miniature.svg`, (route) => ++requests === 1
        ? route.fulfill({ status: 404, headers: { "Cache-Control": "no-store" } })
        : route.fulfill(picture(80, 60)));
    const thumb = await setup(page, "slow");
    await expect.poll(() => requests).toBe(1);
    await expect(thumb).toHaveAttribute("data-state", "loading");

    await morph(page, "/miniature.svg", "First photo", { ready: true });
    await expect(thumb).toHaveAttribute("data-state", "ready", { timeout: 2000 });
    await expect(thumb.locator(image)).toBeVisible();
    await expect(thumb.locator(image)).toHaveJSProperty("naturalWidth", 80);
    expect(requests).toBe(2);
    expect(await events(page)).toEqual([{ state: "ready", src: "/miniature.svg", displayed: true }]);
});

test("a ready morph during a request that then fails checks again right away", async ({ page }) => {
    const firstRequest = hold();
    let requests = 0;
    await page.route(`${url}/miniature.svg`, async (route) => {
        if (++requests > 1) return route.fulfill(picture(80, 60));
        await firstRequest.promise;
        await route.fulfill({ status: 404, headers: { "Cache-Control": "no-store" } });
    });
    const thumb = await setup(page, "single");
    await expect.poll(() => requests).toBe(1);

    await morph(page, "/miniature.svg", "Generated photo", { ready: true });
    // Turbo applies the morph asynchronously; the stale 404 must arrive after it.
    await expect(thumb.locator(image)).toHaveAttribute("alt", "Generated photo");
    firstRequest.release();
    await expect(thumb).toHaveAttribute("data-state", "ready", { timeout: 2000 });
    await expect(thumb.locator(image)).toHaveJSProperty("naturalWidth", 80);
    expect(requests).toBe(2);
    expect(await events(page)).toEqual([{ state: "ready", src: "/miniature.svg", displayed: true }]);
});

test("waits until the image nears the viewport before requesting it", async ({ page }) => {
    let requests = 0;
    await page.route(`${url}/miniature.svg`, (route) => {
        requests++;
        return route.fulfill(picture(80, 60));
    });
    const thumb = await setup(page, "offscreen");
    await page.waitForTimeout(300);
    expect(requests).toBe(0);
    await expect(thumb).toHaveAttribute("data-state", "loading");

    await thumb.scrollIntoViewIfNeeded();
    await expect(thumb).toHaveAttribute("data-state", "ready");
    expect(requests).toBe(1);
});

test("shows an image the server marks as ready without polling for it", async ({ page }) => {
    let requests = 0;
    await page.route(`${url}/miniature.svg`, (route) => {
        requests++;
        return route.fulfill(picture(80, 60));
    });
    const thumb = await setup(page, "ready");
    await expect(thumb.locator(image)).toBeVisible();
    await expect(thumb.locator(image)).toHaveJSProperty("naturalWidth", 80);
    await expect(thumb).toHaveAttribute("data-state", "ready");
    await page.waitForTimeout(300);
    expect(requests).toBe(1);
    expect(await events(page)).toEqual([]);
});

for (const surface of ["modal", "dropdown", "frame"]) {
    test(`reveals the decoded image in a ${surface} without collapsing the reserved box`, async ({ page }) => {
        const response = hold();
        await page.setViewportSize({ width: 390, height: 844 });
        await page.emulateMedia({ reducedMotion: "reduce" });
        await page.route(`${url}/miniature.svg`, async (route) => {
            await response.promise;
            await route.fulfill(picture(80, 60));
        });
        const thumb = await setup(page, surface);
        if (surface !== "frame") await page.getByRole("button", { name: "Show thumbnail" }).click();
        await expect(thumb.locator(loading)).toBeVisible();
        await expect(thumb.locator('[data-slot="spinner"]')).toHaveCSS("animation-name", "hotwire-status-pulse");
        const pendingBox = await thumb.boundingBox();
        expect(pendingBox.width).toBeGreaterThan(0);
        expect(pendingBox.height).toBeGreaterThan(0);
        response.release();
        await expect(thumb.locator(image)).toBeVisible();
        expect(await thumb.locator(image).boundingBox()).toMatchObject({ width: pendingBox.width, height: pendingBox.height });
    });
}

async function setup(page, surface = "") {
    const html = execFileSync(process.env.PHP_BINARY ?? "php", ["tests/Browser/fixtures/render_lazy_image.php", surface]).toString();
    await page.route(`${url}/`, (route) => route.fulfill({
        contentType: "text/html",
        body: `<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><style>${css}</style><main>${html}</main>`,
    }));
    await page.goto(url);
    await page.evaluate(() => {
        window.serverImage = document.querySelector("#thumb").outerHTML;
        window.imageEvents = [];
        document.addEventListener("lazy-image:ready", ({ target, detail }) => {
            window.imageEvents.push({
                state: "ready",
                src: detail.src,
                displayed: detail.image === target.querySelector('[data-slot="lazy-image-image"]'),
            });
        });
        document.addEventListener("lazy-image:unavailable", ({ detail }) => {
            window.imageEvents.push({ state: "unavailable", src: detail.src, reason: detail.reason });
        });
    });
    await page.addScriptTag({ content: bundle });
    return page.locator("#thumb");
}

function hold() {
    let release;
    const promise = new Promise((resolve) => { release = resolve; });
    return { promise, release };
}

function events(page) {
    return page.evaluate(() => window.imageEvents);
}

async function holdFirstDecode(page) {
    await page.addInitScript(() => {
        const decode = HTMLImageElement.prototype.decode;
        HTMLImageElement.prototype.decode = function () {
            if (this.getAttribute("src") === "/miniature.svg" && !window.finishOldDecode) {
                return new Promise((resolve) => { window.finishOldDecode = resolve; });
            }
            return decode.call(this);
        };
    });
}

async function detach(page) {
    await page.evaluate(() => {
        window.detachedImage = document.querySelector("#thumb");
        window.detachedImage.remove();
    });
    await expect.poll(() => page.evaluate(() =>
        !!window.app.getControllerForElementAndIdentifier(window.detachedImage, "lazy-image"),
    )).toBe(false);
}

async function reattach(page) {
    await page.evaluate(() => document.querySelector("main").append(window.detachedImage));
    await expect.poll(() => page.evaluate(() =>
        !!window.app.getControllerForElementAndIdentifier(window.detachedImage, "lazy-image"),
    )).toBe(true);
}

function morph(page, src, alt, { ready = false } = {}) {
    return page.evaluate(({ src, alt, ready }) => {
        const template = document.createElement("template");
        template.innerHTML = window.serverImage;
        template.content.firstElementChild.setAttribute("data-lazy-image-url-value", src);
        template.content.querySelector("img").alt = alt;
        if (ready) {
            template.content.firstElementChild.dataset.state = "ready";
            template.content.querySelector("img").setAttribute("src", src);
        }
        window.Turbo.renderStreamMessage(
            `<turbo-stream action="replace" method="morph" target="thumb"><template>${template.innerHTML}</template></turbo-stream>`,
        );
    }, { src, alt, ready });
}
