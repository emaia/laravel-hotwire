import { expect, test } from "@playwright/test";
import { readFile } from "node:fs/promises";

test("unless switches actions and excludes hidden controls from submission", async ({ page }) => {
    await page.setContent(`
        <form data-controller="conditional-fields">
            <label><input type="radio" name="status" value="accepted">Accepted</label>
            <label><input type="radio" name="status" value="completed">Completed</label>
            <fieldset id="save" data-conditional-fields-target="dependent" data-unless-status="completed">
                <input name="draft" value="Keep working">
                <button name="action" value="save">Save</button>
            </fieldset>
            <fieldset id="complete" data-conditional-fields-target="dependent" data-when-status="completed" hidden disabled>
                <input name="resolution" required>
                <button name="action" value="complete">Complete</button>
            </fieldset>
        </form>
    `);
    await installController(page);
    await page.evaluate(() => {
        document.querySelector("form").addEventListener("submit", (event) => {
            event.preventDefault();
            window.submittedFields = Object.fromEntries(new FormData(event.target, event.submitter));
        });
    });

    await expect(page.getByRole("button", { name: "Save", exact: true })).toBeVisible();
    await expect(page.getByRole("button", { name: "Complete", exact: true })).toBeHidden();
    await expect(page.locator('[name="resolution"]')).toBeDisabled();
    expect(await page.locator("form").evaluate((form) => form.checkValidity())).toBe(true);

    await page.getByRole("button", { name: "Save", exact: true }).click();
    expect(await page.evaluate(() => window.submittedFields)).toEqual({ draft: "Keep working", action: "save" });

    await page.getByRole("radio", { name: "Completed", exact: true }).check();
    await expect(page.getByRole("button", { name: "Save", exact: true })).toBeHidden();
    await expect(page.locator('[name="draft"]')).toBeDisabled();
    await expect(page.getByRole("button", { name: "Complete", exact: true })).toBeVisible();
    await expect(page.locator('[name="resolution"]')).toBeEnabled();
    expect(await page.locator("form").evaluate((form) => form.checkValidity())).toBe(false);

    await page.locator('[name="resolution"]').fill("Resolved");
    await page.getByRole("button", { name: "Complete", exact: true }).click();
    expect(await page.evaluate(() => window.submittedFields)).toEqual({
        status: "completed",
        resolution: "Resolved",
        action: "complete",
    });

    await page.getByRole("radio", { name: "Accepted", exact: true }).check();
    await expect(page.getByRole("button", { name: "Save", exact: true })).toBeVisible();
    await expect(page.locator('[name="resolution"]')).toBeDisabled();
});

test("when and unless preserve disabled states and stay scoped", async ({ page }) => {
    await page.setContent(`
        <section id="first" data-controller="conditional-fields">
            <input name="plan" value="pro">
            <label><input type="checkbox" name="archived" checked>Archived</label>
            <div data-conditional-fields-target="dependent" data-when-plan="pro" data-unless-archived=":checked" hidden>
                <button>Continue</button>
                <button disabled>Restricted</button>
            </div>
        </section>
        <section id="second" data-controller="conditional-fields">
            <input name="archived" type="checkbox">
            <div data-conditional-fields-target="dependent" data-unless-archived=":checked">
                <button>Independent</button>
            </div>
        </section>
    `);
    await installController(page);

    await expect(page.getByRole("button", { name: "Independent" })).toBeEnabled();
    await expect(page.getByRole("button", { name: "Continue" })).toBeHidden();

    await page.getByRole("checkbox", { name: "Archived", exact: true }).uncheck();

    await expect(page.getByRole("button", { name: "Continue" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Continue" })).toBeEnabled();
    await expect(page.getByRole("button", { name: "Restricted" })).toBeDisabled();
    await expect(page.getByRole("button", { name: "Independent" })).toBeEnabled();
});

for (const [mode, method] of [
    ["append", ""],
    ["morph", ' method="morph"'],
]) {
    test(`evaluates dependent targets inserted by Turbo ${mode} beneath a preserved root`, async ({ page }) => {
        await page.setContent(`
            <form id="form" data-controller="conditional-fields">
                <input name="plan" value="starter">
                <label><input name="archived" type="checkbox">Archived</label>
                <div id="dependents"></div>
            </form>
        `);
        await installController(page);
        await page.addScriptTag({ path: "node_modules/@hotwired/turbo/dist/turbo.es2017-umd.js" });
        await page.evaluate(() => {
            window.originalController = window.StimulusApplication.controllers[0];
        });

        await page.evaluate(
            ({ mode, method }) => {
                window.Turbo.renderStreamMessage(`
                <turbo-stream action="${mode === "append" ? "append" : "update"}"${method} target="dependents">
                    <template>
                        <div id="combined" data-conditional-fields-target="dependent"
                            data-when-plan="pro" data-unless-archived=":checked">
                            <input name="details" required>
                            <button disabled>Restricted</button>
                        </div>
                        <fieldset id="unless" data-conditional-fields-target="dependent"
                            data-unless-archived=":checked" hidden disabled>
                            <button>Save</button>
                        </fieldset>
                    </template>
                </turbo-stream>
            `);
            },
            { mode, method },
        );

        await expect(page.locator("#combined")).toBeHidden();
        await expect(page.locator('[name="details"]')).toBeDisabled();
        await expect(page.getByRole("button", { name: "Save", exact: true })).toBeEnabled();
        expect(await page.locator("form").evaluate((form) => form.checkValidity())).toBe(true);
        expect(await page.evaluate(() => window.StimulusApplication.controllers[0] === window.originalController)).toBe(
            true,
        );

        await page.locator('[name="plan"]').fill("pro");
        await expect(page.locator("#combined")).toBeVisible();
        await expect(page.locator('[name="details"]')).toBeEnabled();
        await expect(page.getByRole("button", { name: "Restricted" })).toBeDisabled();
        expect(await page.locator("form").evaluate((form) => form.checkValidity())).toBe(false);

        await page.getByRole("checkbox", { name: "Archived" }).check();
        await expect(page.locator("#combined")).toBeHidden();
        await expect(page.locator("#unless")).toBeHidden();
        await page.getByRole("checkbox", { name: "Archived" }).uncheck();
        await expect(page.locator("#combined")).toBeVisible();
        await expect(page.getByRole("button", { name: "Restricted" })).toBeDisabled();
    });
}

test("retires removed targets and reparses them when they return", async ({ page }) => {
    await page.setContent(`
        <section data-controller="conditional-fields">
            <input name="plan" value="starter">
            <fieldset id="dependent" data-conditional-fields-target="dependent" data-when-plan="pro">
                <input name="details">
            </fieldset>
        </section>
    `);
    await installController(page);
    await expect(page.locator("#dependent")).toBeHidden();
    await page.addScriptTag({ path: "node_modules/@hotwired/turbo/dist/turbo.es2017-umd.js" });
    await page.evaluate(() => {
        window.retiredDependent = document.querySelector("#dependent");
        window.Turbo.renderStreamMessage('<turbo-stream action="remove" target="dependent"></turbo-stream>');
    });
    await expect(page.locator("#dependent")).toHaveCount(0);
    await expect.poll(() => page.evaluate(() => window.StimulusApplication.controllers[0].rules.size)).toBe(0);

    await page.locator('[name="plan"]').fill("pro");
    expect(
        await page.evaluate(() => ({
            hidden: window.retiredDependent.hidden,
            disabled: window.retiredDependent.disabled,
        })),
    ).toEqual({ hidden: true, disabled: true });

    await page.evaluate(() => {
        window.retiredDependent.setAttribute("data-when-plan", "starter");
        document.querySelector("section").append(window.retiredDependent);
    });
    await expect.poll(() => page.evaluate(() => window.StimulusApplication.controllers[0].rules.size)).toBe(1);
    await expect(page.locator("#dependent")).toBeHidden();
    await page.locator('[name="plan"]').fill("starter");
    await expect(page.locator("#dependent")).toBeVisible();
    await expect(page.locator("#dependent")).toBeEnabled();

    await page.locator("#dependent").evaluate((element) => element.removeAttribute("data-conditional-fields-target"));
    await expect.poll(() => page.evaluate(() => window.StimulusApplication.controllers[0].rules.size)).toBe(0);
    await page.locator('[name="plan"]').fill("pro");
    await expect(page.locator("#dependent")).toBeVisible();
});

test("reconnects the same instance with current rules and one listener per event", async ({ page }) => {
    await page.setContent(`
        <section id="root" data-controller="conditional-fields">
            <input name="plan" value="starter">
            <div id="retained" data-conditional-fields-target="dependent" data-when-plan="pro">
                <input name="details">
                <button disabled>Restricted</button>
            </div>
            <fieldset id="removed" data-conditional-fields-target="dependent" data-when-plan="pro"></fieldset>
        </section>
    `);
    await installController(page);
    await expect(page.locator('[name="details"]')).toBeDisabled();
    await page.evaluate(() => {
        window.originalController = window.StimulusApplication.controllers[0];
        window.lifecycle = [];
        for (const name of ["connect", "disconnect", "dependentTargetConnected", "dependentTargetDisconnected"]) {
            const original = window.originalController[name];
            window.originalController[name] = function (...args) {
                window.lifecycle.push(name);
                return original.apply(this, args);
            };
        }
        window.detachedRoot = document.querySelector("#root");
        window.detachedRoot.remove();
    });
    await expect.poll(() => page.evaluate(() => window.StimulusApplication.controllers.length)).toBe(0);
    expect(await page.evaluate(() => window.lifecycle)).toEqual([
        "disconnect",
        "dependentTargetDisconnected",
        "dependentTargetDisconnected",
    ]);
    expect(await page.evaluate(() => window.originalController.rules.size)).toBe(0);
    await page.evaluate(() => {
        const trigger = window.detachedRoot.querySelector('[name="plan"]');
        trigger.value = "pro";
        trigger.dispatchEvent(new Event("change", { bubbles: true }));
    });
    expect(await page.evaluate(() => window.detachedRoot.querySelector("#retained").hidden)).toBe(true);

    await page.evaluate(() => {
        window.detachedRoot.querySelector("#removed").remove();
        window.detachedRoot.insertAdjacentHTML(
            "beforeend",
            `
            <fieldset id="added" data-conditional-fields-target="dependent" data-unless-plan="pro"></fieldset>
        `,
        );
        window.lifecycle = [];
        document.body.append(window.detachedRoot);
    });
    await expect.poll(() => page.evaluate(() => window.StimulusApplication.controllers.length)).toBe(1);
    expect(await page.evaluate(() => window.StimulusApplication.controllers[0] === window.originalController)).toBe(
        true,
    );
    expect(await page.evaluate(() => window.lifecycle)).toEqual([
        "dependentTargetConnected",
        "dependentTargetConnected",
        "connect",
    ]);
    await expect(page.locator("#retained")).toBeVisible();
    await expect(page.locator('[name="details"]')).toBeEnabled();
    await expect(page.getByRole("button", { name: "Restricted" })).toBeDisabled();
    await expect(page.locator("#added")).toBeHidden();
    expect(await page.evaluate(() => window.originalController.rules.size)).toBe(2);

    expect(
        await page.evaluate(() => {
            const controller = window.originalController;
            const original = controller.evaluateAll;
            let evaluations = 0;
            controller.evaluateAll = function () {
                evaluations++;
                return original.call(this);
            };
            const trigger = document.querySelector('[name="plan"]');
            trigger.value = "starter";
            trigger.dispatchEvent(new Event("input", { bubbles: true }));
            trigger.dispatchEvent(new Event("change", { bubbles: true }));
            return evaluations;
        }),
    ).toBe(2);
    await expect(page.locator("#retained")).toBeHidden();
    await expect(page.locator("#added")).toBeVisible();
});

test("dynamic targets belong only to their nearest same-controller root", async ({ page }) => {
    await page.setContent(`
        <section id="outer" data-controller="conditional-fields">
            <input name="plan" value="starter">
        </section>
    `);
    await installController(page);
    await page.locator("#outer").evaluate((element) =>
        element.insertAdjacentHTML(
            "beforeend",
            `
        <fieldset id="outer-dependent" data-conditional-fields-target="dependent" data-when-plan="pro"></fieldset>
        <section id="inner" data-controller="conditional-fields">
            <input name="status" value="completed">
            <fieldset id="inner-dependent" data-conditional-fields-target="dependent" data-unless-status="completed"></fieldset>
        </section>
    `,
        ),
    );
    await expect.poll(() => page.evaluate(() => window.StimulusApplication.controllers.length)).toBe(2);
    expect(
        await page.evaluate(() => {
            return ["outer", "inner"].map((id) => {
                const controller = window.StimulusApplication.getControllerForElementAndIdentifier(
                    document.getElementById(id),
                    "conditional-fields",
                );
                return [...controller.rules.keys()].map((element) => element.id);
            });
        }),
    ).toEqual([["outer-dependent"], ["inner-dependent"]]);
    await expect(page.locator("#outer-dependent")).toBeHidden();
    await expect(page.locator("#inner-dependent")).toBeHidden();
    await page.locator('[name="status"]').fill("accepted");
    await expect(page.locator("#inner-dependent")).toBeVisible();
    await expect(page.locator("#outer-dependent")).toBeHidden();
});

async function installController(page) {
    await page.addScriptTag({ path: "node_modules/@hotwired/stimulus/dist/stimulus.umd.js" });
    const source = (await readFile("resources/js/controllers/conditional_fields_controller.js", "utf8"))
        .replace('import { Controller } from "@hotwired/stimulus";', "const { Controller } = window.Stimulus;")
        .replace(
            "export default class extends Controller",
            "window.ConditionalFieldsController = class extends Controller",
        );
    await page.addScriptTag({ content: source });
    await page.evaluate(() => {
        window.StimulusApplication = window.Stimulus.Application.start();
        window.StimulusApplication.register("conditional-fields", window.ConditionalFieldsController);
    });
    await expect
        .poll(() => page.evaluate(() => window.StimulusApplication.controllers.length))
        .toBe(await page.locator('[data-controller="conditional-fields"]').count());
}
