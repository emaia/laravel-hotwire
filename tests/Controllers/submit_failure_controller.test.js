import { afterEach, expect, test } from "bun:test";

import { mountController, wait } from "../../resources/js/helpers/test_stimulus.js";
import SubmitFailureController from "../../resources/js/controllers/submit_failure_controller.js";

let mounted;

afterEach(async () => {
    await mounted?.cleanup();
    mounted = null;
});

async function mount() {
    mounted = await mountController(
        "submit-failure",
        SubmitFailureController,
        `<form id="contact">
            <div data-controller="submit-failure" role="alert" hidden><p>Could not send</p></div>
        </form>
        <form id="other"></form>`,
    );

    return mounted.root;
}

const form = () => document.getElementById("contact");

function start(target, formSubmission = {}) {
    target.dispatchEvent(new CustomEvent("turbo:submit-start", { bubbles: true, detail: { formSubmission } }));

    return formSubmission;
}

function end(target, detail) {
    target.dispatchEvent(new CustomEvent("turbo:submit-end", { bubbles: true, detail }));
}

const html = (body, status = 500) => ({ isHTML: true, statusCode: status, responseHTML: Promise.resolve(body) });

test.serial("appears when the submission gets no response", async () => {
    const notice = await mount();
    const submission = start(form());

    end(form(), { formSubmission: submission, success: false, error: new TypeError("Failed to fetch") });
    await wait(0);

    expect(notice.hidden).toBe(false);
});

test.serial("appears for an error response without HTML to render", async () => {
    const notice = await mount();

    for (const fetchResponse of [{ isHTML: false, statusCode: 502 }, html("", 500)]) {
        const submission = start(form());
        expect(notice.hidden).toBe(true);

        end(form(), { formSubmission: submission, success: false, fetchResponse });
        await wait(0);

        expect(notice.hidden).toBe(false);
    }
});

test.serial("stays hidden when the submission succeeds or Turbo renders the answer", async () => {
    const notice = await mount();

    for (const detail of [
        { success: true, fetchResponse: { isHTML: false, statusCode: 204 } },
        { success: false, fetchResponse: html("<form>errors</form>", 422) },
        { success: false, fetchResponse: html("<h1>Server Error</h1>", 500) },
    ]) {
        const submission = start(form());
        end(form(), { formSubmission: submission, ...detail });
        await wait(0);

        expect(notice.hidden).toBe(true);
    }
});

test.serial("ignores a submission that a newer one replaced", async () => {
    const notice = await mount();
    const first = start(form());
    const second = start(form());

    end(form(), { formSubmission: first });
    await wait(0);
    expect(notice.hidden).toBe(true);

    end(form(), { formSubmission: second, success: false });
    await wait(0);
    expect(notice.hidden).toBe(false);
});

test.serial("ignores a cancelled submission that ends before the newer one starts", async () => {
    const notice = await mount();
    const failures = [];
    notice.addEventListener("submit-failure:failed", () => failures.push(true));
    const first = start(form());

    end(form(), { formSubmission: first });
    await wait(0);
    start(form());

    expect(failures).toEqual([]);
    expect(notice.hidden).toBe(true);
});

test.serial("appears when reading the response body fails", async () => {
    const notice = await mount();

    end(form(), {
        formSubmission: start(form()),
        success: false,
        fetchResponse: { isHTML: true, statusCode: 500, responseHTML: Promise.reject(new TypeError("network error")) },
    });
    await wait(0);

    expect(notice.hidden).toBe(false);
});

test.serial("hides again when the form is sent again", async () => {
    const notice = await mount();
    end(form(), { formSubmission: start(form()), success: false });
    await wait(0);
    expect(notice.hidden).toBe(false);

    start(form());

    expect(notice.hidden).toBe(true);
});

test.serial("ignores other forms", async () => {
    const notice = await mount();
    const other = document.getElementById("other");

    end(other, { formSubmission: start(other), success: false });
    await wait(0);

    expect(notice.hidden).toBe(true);
});

test.serial("tells the app about the failure", async () => {
    const notice = await mount();
    const failures = [];
    notice.addEventListener("submit-failure:failed", (event) => failures.push(event.detail.fetchResponse?.statusCode ?? null));

    end(form(), { formSubmission: start(form()), success: false, fetchResponse: { isHTML: false, statusCode: 503 } });
    await wait(0);

    expect(failures).toEqual([503]);
});

// --- forms in a Turbo Frame ---

async function mountInFrame() {
    mounted = await mountController(
        "submit-failure",
        SubmitFailureController,
        `<turbo-frame id="editor"><form id="contact">
            <div data-controller="submit-failure" role="alert" hidden><p>Could not send</p></div>
        </form></turbo-frame>`,
    );

    return mounted.root;
}

function frameMissing(prevent = false) {
    const event = new CustomEvent("turbo:frame-missing", { bubbles: true, cancelable: true });
    if (prevent) document.addEventListener("turbo:frame-missing", (missing) => missing.preventDefault(), { once: true });
    document.getElementById("editor").dispatchEvent(event);
}

test.serial("appears when an error page has no frame for the form and the app does not handle it", async () => {
    const notice = await mountInFrame();

    end(form(), { formSubmission: start(form()), success: false, fetchResponse: html("<h1>Server Error</h1>") });
    await wait(0);
    expect(notice.hidden).toBe(true);

    frameMissing();
    await wait(0);
    expect(notice.hidden).toBe(false);
});

test.serial("leaves a missing frame to the app that handles it and a rendered frame to Turbo", async () => {
    const notice = await mountInFrame();

    end(form(), { formSubmission: start(form()), success: false, fetchResponse: html("<h1>Server Error</h1>") });
    await wait(0);
    frameMissing(true);
    await wait(0);
    expect(notice.hidden).toBe(true);

    end(form(), { formSubmission: start(form()), success: false, fetchResponse: html("<turbo-frame id=\"editor\">errors</turbo-frame>", 422) });
    await wait(0);
    document.getElementById("editor").dispatchEvent(new CustomEvent("turbo:frame-render", { bubbles: true }));
    frameMissing();
    await wait(0);
    expect(notice.hidden).toBe(true);
});
