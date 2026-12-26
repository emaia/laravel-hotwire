import { expect, test } from "@playwright/test";
import { readControllerSource as readFile } from "./support/controller_source.js";

test("search clear button is tabbable and Space toggles focused options", async ({ page }) => {
    await page.setContent(`
        <style>
            [data-clear-input-target="clearButton"][data-state="hidden"] { display: none; }
            [data-multi-select-target="trigger"] { width: 180px; }
            [data-multi-select-target="content"] { width: var(--anchor-width); }
        </style>
        <div data-controller="multi-select" data-multi-select-select-all-value="true">
            <select data-multi-select-target="select" name="status[]" multiple hidden>
                <option value="active">Active</option>
                <option value="paused">Paused</option>
            </select>

            <button type="button" data-multi-select-target="trigger" data-action="multi-select#toggle" aria-expanded="false">
                <span data-multi-select-target="value">Select options</span>
            </button>

            <div data-multi-select-target="content" data-state="closed" data-motion="default" hidden inert>
                <span data-controller="clear-input">
                    <input data-slot="multi-select-search" data-multi-select-target="search" data-clear-input-target="input" type="text">
                    <button type="button" data-state="hidden" data-slot="clear-input-button" data-clear-input-target="clearButton">Clear</button>
                </span>
                <button type="button" data-multi-select-target="selectAll" aria-pressed="false">Select all</button>
                <div role="listbox" aria-multiselectable="true">
                    <div data-slot="multi-select-option" data-multi-select-target="option" data-value="active" data-selected="false" role="option" aria-selected="false" tabindex="-1">Active</div>
                    <div data-slot="multi-select-option" data-multi-select-target="option" data-value="paused" data-selected="false" role="option" aria-selected="false" tabindex="-1">Paused</div>
                </div>
                <div data-slot="multi-select-empty" data-multi-select-target="empty" hidden>No options found.</div>
            </div>
        </div>
    `);

    await installControllers(page);

    const trigger = page.locator('[data-multi-select-target="trigger"]');
    const content = page.locator('[data-multi-select-target="content"]');
    const search = page.locator('[data-multi-select-target="search"]');
    const clearButton = page.locator('[data-clear-input-target="clearButton"]');
    const selectAll = page.locator('[data-multi-select-target="selectAll"]');
    const empty = page.locator('[data-multi-select-target="empty"]');
    const active = page.locator('[data-value="active"]');
    const paused = page.locator('[data-value="paused"]');
    const select = page.locator('select[name="status[]"]');

    await trigger.click();
    await expect(content).toBeVisible();
    await expect(search).toBeFocused();

    await search.pressSequentially("missing");
    await expect(empty).toBeVisible();
    await expect(empty).toHaveText("No options found.");
    await expect(selectAll).toBeHidden();
    await expect(selectAll).toHaveAttribute("aria-pressed", "false");

    await search.fill("act");
    await expect(empty).toBeHidden();
    await expect(selectAll).toBeVisible();
    await expect(paused).toBeHidden();
    await expect(clearButton).toBeVisible();

    await page.keyboard.press("Tab");
    await expect(clearButton).toBeFocused();
    await expect(content).toBeVisible();

    await page.keyboard.press("Enter");
    await expect(search).toHaveValue("");
    await expect(paused).toBeVisible();

    await page.keyboard.press("ArrowDown");
    await expect(selectAll).toBeFocused();

    await page.keyboard.press("ArrowUp");
    await expect(search).toBeFocused();

    await page.keyboard.press("ArrowDown");
    await expect(selectAll).toBeFocused();

    await page.keyboard.press("ArrowDown");
    await expect(active).toBeFocused();

    await page.keyboard.press("Space");
    await expect(active).toHaveAttribute("aria-selected", "true");
    await expect(select).toHaveJSProperty("value", "active");

    await page.keyboard.press("Space");
    await expect(active).toHaveAttribute("aria-selected", "false");
    await expect(select).toHaveJSProperty("value", "");
});

test("preserves form baselines across edits, resets and submissions", async ({ page }) => {
    await page.setContent(`
        <form id="filters" data-controller="unsaved-changes">
            <div id="status" data-controller="multi-select" data-multi-select-placeholder-value="Select options">
                <select data-multi-select-target="select" name="status[]" multiple hidden>
                    <option value="active" selected>Active</option>
                    <option value="paused">Paused</option>
                </select>
                <button type="button" data-multi-select-target="trigger" aria-expanded="false">
                    <span data-multi-select-target="value">1 selected</span>
                </button>
                <div data-multi-select-target="content" data-state="closed" data-motion="none" hidden inert>
                    <div data-multi-select-target="list" role="listbox" aria-multiselectable="true">
                        <div data-multi-select-target="option" data-value="active" data-selected="true" role="option" aria-selected="true" tabindex="-1">
                            <span data-slot="multi-select-option-text">Active</span>
                        </div>
                        <div data-multi-select-target="option" data-value="paused" data-selected="false" role="option" aria-selected="false" tabindex="-1">
                            <span data-slot="multi-select-option-text">Paused</span>
                        </div>
                    </div>
                </div>
            </div>
        </form>
        <form id="unrelated"></form>
    `);

    await installControllers(page);

    const form = page.locator("#filters");
    const select = form.locator("select");
    const active = form.locator('[data-value="active"]');
    const paused = form.locator('[data-value="paused"]');
    const value = form.locator('[data-multi-select-target="value"]');

    expect(await changedFields(page)).toEqual([]);

    await toggleOption(page, "active");
    await toggleOption(page, "paused");

    await expect(select.locator('option[value="active"]')).toHaveJSProperty("selected", false);
    await expect(select.locator('option[value="paused"]')).toHaveJSProperty("selected", true);
    expect(await defaultSelections(page)).toEqual([true, false]);
    expect(await changedFields(page)).toEqual(["status[]"]);

    await page.locator("#unrelated").evaluate((unrelated) => {
        unrelated.dispatchEvent(new CustomEvent("turbo:submit-end", { bubbles: true, detail: { success: true } }));
    });
    expect(await changedFields(page)).toEqual(["status[]"]);

    await form.evaluate((element) => element.reset());

    await expect(select.locator('option[value="active"]')).toHaveJSProperty("selected", true);
    await expect(select.locator('option[value="paused"]')).toHaveJSProperty("selected", false);
    await expect(active).toHaveAttribute("data-selected", "true");
    await expect(paused).toHaveAttribute("data-selected", "false");
    await expect(value).toHaveText("1 selected");
    expect(await changedFields(page)).toEqual([]);

    await toggleOption(page, "active");
    await toggleOption(page, "paused");
    await form.evaluate((element) => {
        element.dispatchEvent(new CustomEvent("turbo:submit-end", { bubbles: true, detail: { success: true } }));
        const [active, paused] = element.querySelector("select").options;
        active.defaultSelected = false;
        paused.defaultSelected = true;
        active.selected = false;
        paused.selected = true;
        element.insertAdjacentHTML("beforeend", '<p aria-invalid="true">Validation failed</p>');
        document.dispatchEvent(new CustomEvent("turbo:render"));
    });

    expect(await defaultSelections(page)).toEqual([true, false]);
    expect(await changedFields(page)).toEqual(["status[]"]);

    await form.evaluate((element) => {
        element.querySelector('[aria-invalid="true"]').remove();
        element.dispatchEvent(new CustomEvent("turbo:submit-end", { bubbles: true, detail: { success: true } }));
        document.dispatchEvent(new CustomEvent("turbo:render"));
    });

    expect(await defaultSelections(page)).toEqual([false, true]);
    expect(await changedFields(page)).toEqual([]);
});

test("fixed strategy lets the panel cross drawer clipping boundaries", async ({ page }) => {
    await page.setContent(`
        <style>
            .hidden { display: none; }
            body { margin: 0; }
            [data-slot="drawer-popup"] {
                position: fixed;
                top: 40px;
                right: 0;
                width: 260px;
                height: 320px;
                border: 1px solid black;
                will-change: transform;
                overflow: hidden;
            }
            [data-slot="drawer-content"] { height: 100%; overflow: hidden; }
            [data-slot="drawer-body"] { height: 100%; overflow-y: auto; padding: 24px; }
            [data-controller="multi-select"] { display: block; width: 180px; margin-left: 24px; margin-top: 80px; }
            [data-multi-select-target="trigger"] { width: 180px; height: 32px; }
            [data-multi-select-target="content"] { width: var(--anchor-width); min-width: 120px; background: white; border: 1px solid black; }
        </style>
        <div data-slot="drawer-popup">
            <div data-slot="drawer-content">
                <div data-slot="drawer-body">
                    <div data-controller="multi-select"
                         data-multi-select-side-value="left"
                         data-multi-select-align-value="start">
                        <select data-multi-select-target="select" name="status[]" multiple hidden>
                            <option value="active">Active</option>
                        </select>
                        <button type="button" data-multi-select-target="trigger" data-action="multi-select#toggle" aria-expanded="false">
                            <span data-multi-select-target="value">Select options</span>
                        </button>
                        <div data-multi-select-target="content" data-state="closed" data-motion="default" hidden inert>
                            <input data-multi-select-target="search" type="text">
                            <div role="listbox" aria-multiselectable="true">
                                <div data-slot="multi-select-option" data-multi-select-target="option" data-value="active" data-selected="false" role="option" aria-selected="false" tabindex="-1">Active</div>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    `);

    await installControllers(page);

    const content = page.locator('[data-multi-select-target="content"]');

    await page.locator('[data-multi-select-target="trigger"]').click();
    // The panel has a layout box before it can receive pointer events.
    await expect(content).toHaveAttribute("data-state", "open");

    const { hitX, drawerLeft, hitsPanel } = await content.evaluate((panel) => {
        const { left, top } = panel.getBoundingClientRect();
        const hitX = left + 8;
        const drawer = panel.closest('[data-slot="drawer-popup"]');

        return {
            hitX,
            drawerLeft: drawer.getBoundingClientRect().left,
            hitsPanel: panel.contains(document.elementFromPoint(hitX, top + 8)),
        };
    });

    expect(hitX).toBeLessThan(drawerLeft);
    expect(hitsPanel).toBe(true);
});

test("preserves managed focus when open content is morphed", async ({ page }) => {
    await page.setContent(`
        <div data-controller="multi-select">
            <select data-multi-select-target="select" multiple hidden>
                <option value="active">Active</option>
            </select>
            <button type="button" data-multi-select-target="trigger" data-action="multi-select#toggle">
                <span data-multi-select-target="value">Select options</span>
            </button>
            <div data-multi-select-target="content" data-state="closed" data-motion="default" hidden inert>
                <input id="morphed-search" data-multi-select-target="search" type="text">
                <div data-multi-select-target="list">
                    <div data-multi-select-target="option" data-value="active" data-selected="false">Active</div>
                </div>
            </div>
        </div>
    `);
    await installControllers(page);

    const content = page.locator('[data-multi-select-target="content"]');
    await page.locator('[data-multi-select-target="trigger"]').click();
    await expect(page.locator("#morphed-search")).toBeFocused();

    await content.evaluate((element) => element.replaceWith(element.cloneNode(true)));

    await expect(content).toBeVisible();
    await expect(page.locator("#morphed-search")).toBeFocused();

    await page.locator('[data-multi-select-target="trigger"]').focus();
    await content.evaluate((element) => element.replaceWith(element.cloneNode(true)));

    await expect(content).toBeVisible();
    await expect(page.locator('[data-multi-select-target="trigger"]')).toBeFocused();
});

test("list-all summaries are capped before they can size the trigger", async ({ page }) => {
    await page.setContent(`
        <style>
            [data-controller="multi-select"] { width: 220px; }
            [data-multi-select-target="trigger"] {
                align-items: center;
                border: 1px solid black;
                box-sizing: border-box;
                display: inline-flex;
                gap: 8px;
                justify-content: space-between;
                overflow: hidden;
                padding: 4px 8px;
                width: 220px;
            }
            [data-slot="multi-select-value"] {
                flex: 1 1 0%;
                min-width: 0;
                overflow: hidden;
                text-overflow: ellipsis;
                white-space: nowrap;
            }
            [data-slot="multi-select-trigger-icon"] { flex-shrink: 0; width: 16px; }
        </style>
        <div data-controller="multi-select" data-multi-select-list-all-value="true">
            <select data-multi-select-target="select" name="countries[]" multiple hidden>
                <option value="AR">Argentina</option>
                <option value="AU">Australia</option>
                <option value="BR">Brazil</option>
                <option value="CA">Canada</option>
                <option value="CL">Chile</option>
                <option value="CO">Colombia</option>
                <option value="DE">Germany</option>
                <option value="ES">Spain</option>
                <option value="FR">France</option>
                <option value="GB">United Kingdom</option>
            </select>
            <button type="button" data-multi-select-target="trigger" data-action="multi-select#toggle" aria-expanded="false">
                <span data-slot="multi-select-value" data-multi-select-target="value">Select countries</span>
                <span data-slot="multi-select-trigger-icon" aria-hidden="true">v</span>
            </button>
            <div data-multi-select-target="content" data-state="closed" data-motion="default" hidden inert>
                <input data-multi-select-target="search" type="text">
                <div role="listbox" aria-multiselectable="true">
                    ${["AR", "AU", "BR", "CA", "CL", "CO", "DE", "ES", "FR", "GB"].map((value) => `
                        <div data-slot="multi-select-option" data-multi-select-target="option" data-value="${value}" data-selected="false" role="option" aria-selected="false" tabindex="-1">${countryName(value)}</div>
                    `).join("")}
                </div>
            </div>
        </div>
    `);

    await installControllers(page);

    const trigger = page.locator('[data-multi-select-target="trigger"]');
    const value = page.locator('[data-multi-select-target="value"]');

    await page.locator('[data-multi-select-target="option"]').evaluateAll((options) => {
        options.forEach((option) => option.click());
    });

    await expect(value).toHaveText("Argentina, Australia, Brazil, +7 more");
    await expect(value).toHaveAttribute("title", "Argentina, Australia, Brazil, Canada, Chile, Colombia, Germany, Spain, France, United Kingdom");
    expect(Math.round((await trigger.boundingBox()).width)).toBe(220);
});

async function mountSortedOptions(page, attributes = "") {
    await page.setContent(`
        <style>.hidden { display: none; }</style>
        <div data-controller="multi-select" data-multi-select-sort-selected-value="true" ${attributes}>
            <select data-multi-select-target="select" name="status[]" multiple hidden>
                <option value="active">Active</option>
                <option value="paused">Paused</option>
                <option value="archived">Archived</option>
            </select>
            <button type="button" data-multi-select-target="trigger" data-action="multi-select#toggle keydown->multi-select#onTriggerKeydown" aria-expanded="false">
                <span data-multi-select-target="value">Select status</span>
            </button>
            <div data-multi-select-target="content" data-state="closed" data-motion="default" hidden inert>
                <input data-multi-select-target="search" type="text">
                <div data-multi-select-target="list" role="listbox" aria-multiselectable="true">
                    <div data-slot="multi-select-option" data-multi-select-target="option" data-value="active" data-selected="false" role="option" aria-selected="false" tabindex="-1">Active</div>
                    <div data-slot="multi-select-option" data-multi-select-target="option" data-value="paused" data-selected="false" role="option" aria-selected="false" tabindex="-1">Paused</div>
                    <div data-slot="multi-select-option" data-multi-select-target="option" data-value="archived" data-selected="false" role="option" aria-selected="false" tabindex="-1">Archived</div>
                </div>
            </div>
        </div>
    `);

    await installControllers(page);
}

test("sort-selected keeps the menu open after selecting an option", async ({ page }) => {
    await mountSortedOptions(page);
    const content = page.locator('[data-multi-select-target="content"]');
    const archived = page.locator('[data-value="archived"]');

    await page.locator('[data-multi-select-target="trigger"]').click();
    await archived.click();

    await expect(content).toBeVisible();
    await expect(archived).toBeFocused();
    await expect(page.locator('[data-multi-select-target="option"]').first()).toHaveAttribute("data-value", "archived");
});

test("close-list-on-item-select returns focus on selection and keeps the list open for a replacement", async ({ page }) => {
    await mountSortedOptions(page, 'data-multi-select-max-value="1" data-multi-select-close-list-on-item-select-value="true"');
    const trigger = page.locator('[data-multi-select-target="trigger"]');
    const search = page.getByRole("textbox");
    const archived = page.getByRole("option", { name: "Archived" });
    const paused = page.getByRole("option", { name: "Paused" });

    await trigger.click();
    await archived.click();
    await expect(trigger).toHaveAttribute("aria-expanded", "false");
    await expect(trigger).toBeFocused();

    await page.keyboard.press("Enter");
    await expect(search).toBeFocused();
    await expect(paused).toBeDisabled();
    await page.keyboard.press("ArrowDown");
    await expect(archived).toBeFocused();
    await page.keyboard.press("Space");
    await expect(archived).toHaveAttribute("aria-selected", "false");
    await expect(archived).toBeFocused();
    await expect(paused).toBeEnabled();

    await page.keyboard.press("ArrowUp");
    await expect(paused).toBeFocused();
    await page.keyboard.press("Enter");
    await expect(trigger).toHaveAttribute("aria-expanded", "false");
    await expect(trigger).toBeFocused();

    await trigger.click();
    await paused.click();
    await expect(paused).toHaveAttribute("aria-selected", "false");
    await expect(paused).toBeFocused();
    await expect(trigger).toHaveAttribute("aria-expanded", "true");
});

test("close-list-on-item-select respects focus moved by a change listener", async ({ page }) => {
    await mountSortedOptions(page, 'data-multi-select-close-list-on-item-select-value="true"');
    await page.locator("select").evaluate((select) => {
        const next = document.body.appendChild(document.createElement("button"));
        next.textContent = "Continue";
        select.addEventListener("change", () => next.focus());
    });

    await page.locator('[data-multi-select-target="trigger"]').click();
    await page.getByRole("option", { name: "Paused" }).click();
    await expect(page.getByRole("button", { name: "Continue" })).toBeFocused();
});

async function installControllers(page) {
    await page.addScriptTag({ path: "node_modules/@hotwired/stimulus/dist/stimulus.umd.js" });
    await page.addScriptTag({ path: "node_modules/@floating-ui/core/dist/floating-ui.core.umd.min.js" });
    await page.addScriptTag({ path: "node_modules/@floating-ui/dom/dist/floating-ui.dom.umd.min.js" });
    await page.addScriptTag({ content: await bundle() });
    await page.evaluate(() => {
        window.app = window.Stimulus.Application.start();
        window.app.register("clear-input", window.ClearInputController);
        window.app.register("multi-select", window.MultiSelectController);
        window.app.register("unsaved-changes", window.UnsavedChangesController);
    });
}

async function bundle() {
    const composition = (await readFile("resources/js/controllers/_composition.js", "utf8"))
        .replace("export function isComposing", "function isComposing");
    const floating = (await readFile("resources/js/controllers/_floating.js", "utf8"))
        .replace(/import \{[^}]*\} from "@floating-ui\/dom";\s*/, "")
        .replace("export function createFloating", "function createFloating");
    const presence = (await readFile("resources/js/controllers/_presence.js", "utf8"))
        .replace("export function createPresence", "function createPresence");
    const formErrors = (await readFile("resources/js/controllers/_form_errors.js", "utf8"))
        .replace("export function formHasErrors", "function formHasErrors");
    const frameEvents = (await readFile("resources/js/controllers/_frame_events.js", "utf8"))
        .replaceAll("export function ", "function ");
    const clearInput = (await readFile("resources/js/controllers/clear_input_controller.js", "utf8"))
        .replace('import { Controller } from "@hotwired/stimulus";', "")
        .replace('import { isComposing } from "./_composition.js";', "")
        .replace("export default class extends Controller", "class ClearInputController extends Controller");
    const multiSelect = (await readFile("resources/js/controllers/multi_select_controller.js", "utf8"))
        .replace('import { Controller } from "@hotwired/stimulus";', "")
        .replace(/import \{[^}]*\} from "\.\/_composition\.js";\s*/, "")
        .replace(/import \{[^}]*\} from "\.\/_floating\.js";\s*/, "")
        .replace(/import \{[^}]*\} from "\.\/_form_errors\.js";\s*/, "")
        .replace(/import \{[^}]*\} from "\.\/_frame_events\.js";\s*/, "")
        .replace(/import \{[^}]*\} from "\.\/_presence\.js";\s*/, "")
        .replace(/import \{[^}]*\} from "\.\/_top_layer\.js";\s*/, "")
        .replace("export default class extends Controller", "class MultiSelectController extends Controller");
    const unsavedChanges = (await readFile("resources/js/controllers/unsaved_changes_controller.js", "utf8"))
        .replace('import { Controller } from "@hotwired/stimulus";', "")
        .replace("export default class extends Controller", "class UnsavedChangesController extends Controller");

    const topLayer = (await readFile("resources/js/controllers/_top_layer.js", "utf8"))
        .replace("export function createTopLayer", "function createTopLayer");

    return `
        const { Controller } = window.Stimulus;
        const { arrow, autoUpdate, computePosition, flip, hide, offset, shift, size } = window.FloatingUIDOM;
        ${composition}
        ${floating}
        ${presence}
        ${formErrors}
        ${frameEvents}
        ${topLayer}
        ${clearInput}
        ${multiSelect}
        ${unsavedChanges}
        window.ClearInputController = ClearInputController;
        window.MultiSelectController = MultiSelectController;
        window.UnsavedChangesController = UnsavedChangesController;
    `;
}

async function toggleOption(page, value) {
    await page.locator(`#status [data-value="${value}"]`).evaluate((option) => {
        window.app
            .getControllerForElementAndIdentifier(document.getElementById("status"), "multi-select")
            .toggleOption(option);
    });
}

async function changedFields(page) {
    return page.locator("#filters").evaluate((form) => {
        return window.app
            .getControllerForElementAndIdentifier(form, "unsaved-changes")
            .formChanges(form)
            .map((element) => element.name);
    });
}

async function defaultSelections(page) {
    return page.locator("#filters select").evaluate((select) => {
        return [...select.options].map((option) => option.defaultSelected);
    });
}

function countryName(value) {
    return {
        AR: "Argentina",
        AU: "Australia",
        BR: "Brazil",
        CA: "Canada",
        CL: "Chile",
        CO: "Colombia",
        DE: "Germany",
        ES: "Spain",
        FR: "France",
        GB: "United Kingdom",
    }[value];
}
