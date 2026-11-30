import { expect, test } from "@playwright/test";
import { readFile } from "node:fs/promises";

const markup = `
    <div id="host" data-controller="char-counter">
        <textarea id="field" data-char-counter-target="input" maxlength="100">Teste</textarea>
        <small id="counter" data-char-counter-target="counter">0</small>
    </div>
`;

let errors;

test.beforeEach(async ({ page }) => {
    errors = trackErrors(page);
});

test.afterEach(() => {
    expect(errors).toEqual([]);
});

test("tolerates turbo:render while the input target is transiently absent", async ({ page }) => {
    await page.setContent(markup);
    await installController(page);
    await expect(page.locator("#counter")).toHaveText("5");

    await page.evaluate(async () => {
        document.querySelector("#field").remove();
        document.dispatchEvent(new CustomEvent("turbo:render"));
        await new Promise((resolve) => setTimeout(resolve, 0));
    });

    await expect(page.locator("#counter")).toHaveText("5");

    await page.evaluate(() => {
        const input = document.createElement("textarea");
        input.id = "replacement";
        input.maxLength = 100;
        input.value = "Novo conteúdo";
        input.setAttribute("data-char-counter-target", "input");
        document.querySelector("#host").prepend(input);
    });

    await expect(page.locator("#counter")).toHaveText("13");
    await page.locator("#replacement").fill("abc");
    await expect(page.locator("#counter")).toHaveText("3");
});

test("disconnects cleanly after the input target was removed first", async ({ page }) => {
    await page.setContent(markup);
    await installController(page);
    await expect(page.locator("#counter")).toHaveText("5");

    const result = await page.evaluate(async () => {
        const host = document.querySelector("#host");
        const input = document.querySelector("#field");
        const counter = document.querySelector("#counter");
        const controller = window.app.getControllerForElementAndIdentifier(host, "char-counter");
        const removals = { input: 0, render: 0 };
        const removeInputListener = input.removeEventListener.bind(input);
        input.removeEventListener = (type, listener, options) => {
            if (type === "input" && listener === controller.update) removals.input++;
            removeInputListener(type, listener, options);
        };
        const removeDocumentListener = document.removeEventListener.bind(document);
        document.removeEventListener = (type, listener, options) => {
            if (type === "turbo:render" && listener === controller.update) removals.render++;
            removeDocumentListener(type, listener, options);
        };

        input.remove();
        await new Promise((resolve) => setTimeout(resolve, 0));
        host.remove();
        await new Promise((resolve) => setTimeout(resolve, 0));

        const updates = watchUpdates(counter);
        input.value = "orphan";
        input.dispatchEvent(new Event("input", { bubbles: true }));
        document.dispatchEvent(new CustomEvent("turbo:render"));
        await new Promise((resolve) => setTimeout(resolve, 0));

        return { updates: updates(), text: counter.textContent, removals };
    });

    expect(result).toEqual({ updates: 0, text: "5", removals: { input: 1, render: 1 } });
});

test("stops responding to the old input and turbo:render after the host is discarded", async ({ page }) => {
    await page.setContent(markup);
    await installController(page);
    await expect(page.locator("#counter")).toHaveText("5");

    const result = await page.evaluate(async () => {
        const host = document.querySelector("#host");
        const input = document.querySelector("#field");
        const counter = document.querySelector("#counter");

        host.remove();
        await new Promise((resolve) => setTimeout(resolve, 0));

        const updates = watchUpdates(counter);
        input.value = "discarded";
        input.dispatchEvent(new Event("input", { bubbles: true }));
        document.dispatchEvent(new CustomEvent("turbo:render"));
        await new Promise((resolve) => setTimeout(resolve, 0));

        return { updates: updates(), text: counter.textContent };
    });

    expect(result).toEqual({ updates: 0, text: "5" });
});

test("follows replaced input and counter targets while the host is preserved", async ({ page }) => {
    await page.setContent(markup);
    await installController(page);
    await expect(page.locator("#counter")).toHaveText("5");

    const result = await page.evaluate(async () => {
        const host = document.querySelector("#host");
        const oldInput = document.querySelector("#field");
        const oldCounter = document.querySelector("#counter");

        host.innerHTML = `
            <textarea id="new-field" data-char-counter-target="input" maxlength="100">Substituído</textarea>
            <small id="new-counter" data-char-counter-target="counter">0</small>
        `;
        await new Promise((resolve) => setTimeout(resolve, 0));

        const newInput = document.querySelector("#new-field");
        const newCounter = document.querySelector("#new-counter");
        const initial = newCounter.textContent;

        const oldUpdates = watchUpdates(oldCounter);
        const newUpdates = watchUpdates(newCounter);

        oldInput.value = "stale input";
        oldInput.dispatchEvent(new Event("input", { bubbles: true }));
        await new Promise((resolve) => setTimeout(resolve, 0));
        const afterOldInput = { old: oldUpdates(), new: newUpdates(), text: newCounter.textContent };

        newInput.value = "abcd";
        newInput.dispatchEvent(new Event("input", { bubbles: true }));
        await new Promise((resolve) => setTimeout(resolve, 0));

        return {
            initial,
            afterOldInput,
            afterNewInput: { old: oldUpdates(), new: newUpdates(), text: newCounter.textContent },
        };
    });

    expect(result).toEqual({
        initial: "11",
        afterOldInput: { old: 0, new: 0, text: "11" },
        afterNewInput: { old: 0, new: 1, text: "4" },
    });
});

test("does not accumulate listeners across repeated reconnections", async ({ page }) => {
    await page.setContent(`<main id="stage">${markup}</main>`);
    await installController(page);
    await expect(page.locator("#counter")).toHaveText("5");

    const result = await page.evaluate(async () => {
        const stage = document.querySelector("#stage");
        const host = document.querySelector("#host");
        const input = document.querySelector("#field");
        const counter = document.querySelector("#counter");

        for (let cycle = 0; cycle < 5; cycle++) {
            host.remove();
            await new Promise((resolve) => setTimeout(resolve, 0));
            stage.append(host);
            await new Promise((resolve) => setTimeout(resolve, 0));
        }

        const inputUpdates = watchUpdates(counter);
        input.value = "ab";
        input.dispatchEvent(new Event("input", { bubbles: true }));
        await new Promise((resolve) => setTimeout(resolve, 0));
        const afterInput = { updates: inputUpdates(), text: counter.textContent };

        const renderUpdates = watchUpdates(counter);
        document.dispatchEvent(new CustomEvent("turbo:render"));
        await new Promise((resolve) => setTimeout(resolve, 0));

        return { afterInput, afterRender: renderUpdates() };
    });

    expect(result).toEqual({ afterInput: { updates: 1, text: "2" }, afterRender: 1 });
});

test("ignores stale input events before target disconnection callbacks run", async ({ page }) => {
    await page.setContent(markup);
    await installController(page);
    await expect(page.locator("#counter")).toHaveText("5");

    const result = await page.evaluate(() => {
        const oldInput = document.querySelector("#field");
        const replacement = oldInput.cloneNode(true);
        replacement.value = "replacement";
        oldInput.replaceWith(replacement);
        const counter = document.querySelector("#counter");
        counter.textContent = "pending";

        oldInput.dispatchEvent(new Event("input", { bubbles: true }));

        return counter.textContent;
    });

    expect(result).toBe("pending");
    await expect(page.locator("#counter")).toHaveText("11");
});

test("ignores input and render events immediately after the host is discarded", async ({ page }) => {
    await page.setContent(markup);
    await installController(page);
    await expect(page.locator("#counter")).toHaveText("5");

    const result = await page.evaluate(() => {
        const host = document.querySelector("#host");
        const input = document.querySelector("#field");
        const counter = document.querySelector("#counter");
        host.remove();
        input.value = "orphan";

        input.dispatchEvent(new Event("input", { bubbles: true }));
        document.dispatchEvent(new CustomEvent("turbo:render"));

        return counter.textContent;
    });

    expect(result).toBe("5");
});

test("re-syncs a counter added after connect or replaced after removal", async ({ page }) => {
    await page.setContent(markup.replace('<small id="counter" data-char-counter-target="counter">0</small>', ""));
    await installController(page);

    await page.evaluate(() => {
        const counter = document.createElement("small");
        counter.id = "counter";
        counter.dataset.charCounterTarget = "counter";
        document.querySelector("#host").append(counter);
    });
    await expect(page.locator("#counter")).toHaveText("5");

    await page.evaluate(async () => {
        window.oldCounter = document.querySelector("#counter");
        window.oldCounter.remove();
        const input = document.querySelector("#field");
        input.value = "updated";
        input.dispatchEvent(new Event("input", { bubbles: true }));
        document.dispatchEvent(new CustomEvent("turbo:render"));
        await new Promise((resolve) => setTimeout(resolve, 0));

        const counter = document.createElement("small");
        counter.id = "counter";
        counter.dataset.charCounterTarget = "counter";
        document.querySelector("#host").append(counter);
    });

    await expect(page.locator("#counter")).toHaveText("7");
    await page.locator("#field").fill("ok");
    await expect(page.locator("#counter")).toHaveText("2");
    expect(await page.evaluate(() => window.oldCounter.textContent)).toBe("5");
});

test("survives a Turbo Stream morph that swaps the field and a full host replacement", async ({ page }) => {
    await page.setContent(markup);
    await page.addScriptTag({ path: "node_modules/@hotwired/turbo/dist/turbo.es2017-umd.js" });
    await installController(page);
    await expect(page.locator("#counter")).toHaveText("5");

    await page.evaluate(() => {
        window.Turbo.renderStreamMessage(`
            <turbo-stream action="update" method="morph" target="host">
                <template>
                    <textarea id="field-2" data-char-counter-target="input" maxlength="100">Morfado pelo servidor</textarea>
                    <small id="counter" data-char-counter-target="counter">0</small>
                </template>
            </turbo-stream>
        `);
    });

    await expect(page.locator("#field-2")).toBeAttached();
    await expect(page.locator("#counter")).toHaveText("21");
    await page.locator("#field-2").fill("xy");
    await expect(page.locator("#counter")).toHaveText("2");

    await page.evaluate(() => {
        window.Turbo.renderStreamMessage(`
            <turbo-stream action="replace" target="host">
                <template>
                    <div id="host" data-controller="char-counter" data-char-counter-countdown-value="true">
                        <textarea id="field-3" data-char-counter-target="input" maxlength="10">abc</textarea>
                        <small id="counter" data-char-counter-target="counter">0</small>
                    </div>
                </template>
            </turbo-stream>
        `);
    });

    await expect(page.locator("#counter")).toHaveText("7");
    await page.locator("#field-3").fill("abcdef");
    await expect(page.locator("#counter")).toHaveText("4");
});

test("re-syncs after a rejected form submission is morphed into the page", async ({ page }) => {
    const origin = "http://char-counter.test";
    let submissions = 0;

    await page.route(`${origin}/**`, async (route) => {
        const url = new URL(route.request().url());

        if (url.pathname === "/stimulus.js") {
            return route.fulfill({
                path: "node_modules/@hotwired/stimulus/dist/stimulus.umd.js",
                contentType: "text/javascript",
            });
        }

        if (url.pathname === "/turbo.js") {
            return route.fulfill({
                path: "node_modules/@hotwired/turbo/dist/turbo.es2017-umd.js",
                contentType: "text/javascript",
            });
        }

        if (url.pathname === "/controller.js") {
            return route.fulfill({ body: await bootScript(), contentType: "text/javascript" });
        }

        if (url.pathname === "/form" && route.request().method() === "POST") {
            submissions++;
            const body = new URLSearchParams(route.request().postData() ?? "").get("body") ?? "";

            return route.fulfill({
                status: 422,
                contentType: "text/html",
                body: formPage(`field-${submissions}`, body, "O conteúdo é inválido."),
            });
        }

        return route.fulfill({ contentType: "text/html", body: formPage("field-0", "Teste") });
    });

    await page.goto(`${origin}/form`);
    await expect(page.locator("#counter")).toHaveText("5");

    for (const [attempt, value] of ["Primeira revisão", "Segunda"].entries()) {
        await page.evaluate(() => {
            window.previousHost = document.querySelector("#host");
            window.previousController = window.app.getControllerForElementAndIdentifier(
                window.previousHost,
                "char-counter",
            );
            window.previousInput = document.querySelector("textarea");
        });
        await page.locator("textarea").fill(value);
        await expect(page.locator("#counter")).toHaveText(String(value.length));
        await page.locator("button").click();

        await expect(page.locator(`#field-${attempt + 1}`)).toBeAttached();
        await expect(page.locator("#error")).toHaveText("O conteúdo é inválido.");
        await expect(page.locator("#counter")).toHaveText(String(value.length));
        expect(
            await page.evaluate(() => ({
                sameHost: window.previousHost === document.querySelector("#host"),
                sameController:
                    window.previousController ===
                    window.app.getControllerForElementAndIdentifier(document.querySelector("#host"), "char-counter"),
                retiredInput: !window.previousInput.isConnected,
            })),
        ).toEqual({ sameHost: true, sameController: true, retiredInput: true });
    }

    await page.locator("textarea").fill("ok");
    await expect(page.locator("#counter")).toHaveText("2");
});

test("keeps isolated and Frame counters independent through a real Frame navigation", async ({ page }) => {
    const origin = "http://char-counter.test";
    const frame = (value) => `
        <turbo-frame id="editor">
            <div id="frame-host" data-controller="char-counter">
                <textarea id="frame-field" data-char-counter-target="input" maxlength="100">${value}</textarea>
                <small id="frame-counter" data-char-counter-target="counter">0</small>
            </div>
            <a href="/frame">Reload field</a>
        </turbo-frame>
    `;

    await page.route(`${origin}/**`, async (route) => {
        const path = new URL(route.request().url()).pathname;
        if (path === "/stimulus.js") {
            return route.fulfill({
                path: "node_modules/@hotwired/stimulus/dist/stimulus.umd.js",
                contentType: "text/javascript",
            });
        }
        if (path === "/turbo.js") {
            return route.fulfill({
                path: "node_modules/@hotwired/turbo/dist/turbo.es2017-umd.js",
                contentType: "text/javascript",
            });
        }
        if (path === "/controller.js") {
            return route.fulfill({ body: await bootScript(), contentType: "text/javascript" });
        }
        return route.fulfill({
            contentType: "text/html",
            body:
                path === "/frame"
                    ? frame("New field")
                    : `<!doctype html>
                <html><head>
                    <script src="/turbo.js"></script>
                    <script src="/stimulus.js"></script>
                    <script src="/controller.js"></script>
                </head><body>${markup}${frame("Initial")}</body></html>`,
        });
    });

    await page.goto(origin);
    await expect(page.locator("#counter")).toHaveText("5");
    await expect(page.locator("#frame-counter")).toHaveText("7");
    await page.evaluate(() => {
        window.retiredHost = document.querySelector("#frame-host");
        window.retiredInput = document.querySelector("#frame-field");
        window.retiredCounter = document.querySelector("#frame-counter");
        window.retiredUpdates = watchUpdates(window.retiredCounter);
    });

    await page.getByRole("link", { name: "Reload field" }).click();
    await expect(page.locator("#frame-field")).toHaveValue("New field");
    await expect(page.locator("#frame-counter")).toHaveText("9");
    await page.locator("#frame-field").fill("abc");
    await expect(page.locator("#frame-counter")).toHaveText("3");
    await expect(page.locator("#counter")).toHaveText("5");

    const retired = await page.evaluate(() => {
        window.retiredInput.value = "orphan";
        window.retiredInput.dispatchEvent(new Event("input", { bubbles: true }));
        document.dispatchEvent(new CustomEvent("turbo:render"));
        return {
            detached: !window.retiredHost.isConnected,
            updates: window.retiredUpdates(),
            text: window.retiredCounter.textContent,
        };
    });
    expect(retired).toEqual({ detached: true, updates: 0, text: "7" });
});

function formPage(fieldId, value, error = "") {
    return `<!doctype html>
        <html>
            <head>
                <meta name="turbo-refresh-method" content="morph">
                <script src="/turbo.js"></script>
                <script src="/stimulus.js"></script>
                <script src="/controller.js"></script>
            </head>
            <body>
                <form action="/form" method="post">
                    <div id="host" data-controller="char-counter">
                        <textarea id="${fieldId}" name="body" data-char-counter-target="input" maxlength="100">${value}</textarea>
                        <small id="counter" data-char-counter-target="counter">0</small>
                    </div>
                    ${error ? `<p id="error">${error}</p>` : ""}
                    <button>Salvar</button>
                </form>
            </body>
        </html>`;
}

function trackErrors(page) {
    const collected = [];

    page.on("pageerror", (error) => collected.push(error.message));
    page.on("console", (message) => {
        // The rejected-submission fixture answers 422 on purpose; Chromium logs every non-2xx response.
        if (message.type() === "error" && !message.text().startsWith("Failed to load resource")) {
            collected.push(message.text());
        }
    });

    return collected;
}

async function installController(page) {
    await page.addScriptTag({ path: "node_modules/@hotwired/stimulus/dist/stimulus.umd.js" });
    await page.addScriptTag({ content: await bootScript() });
    await page.waitForFunction(() => window.app?.controllers.length > 0);
}

async function bootScript() {
    const source = await readFile("resources/js/controllers/char_counter_controller.js", "utf8");

    return source
        .replace('import { Controller } from "@hotwired/stimulus";', "const { Controller } = window.Stimulus;")
        .replace("export default class extends Controller", "class CharCounterController extends Controller").concat(`
            window.watchUpdates = (counter) => {
                let count = 0;
                const observer = new MutationObserver((records) => { count += records.length; });
                observer.observe(counter, { childList: true, characterData: true, subtree: true });

                return () => {
                    count += observer.takeRecords().length;
                    return count;
                };
            };

            if (!window.app) {
                window.app = window.Stimulus.Application.start();
                window.app.register("char-counter", CharCounterController);
            }
        `);
}
