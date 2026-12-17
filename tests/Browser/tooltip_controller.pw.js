import { expect, test } from "@playwright/test";
import { readControllerSource as readFile } from "./support/controller_source.js";

test("shows a basic tooltip on hover", async ({ page }) => {
    await page.setContent(`
        <button data-controller="tooltip">
            Hover me
            ${tooltipTemplate("Hello tooltip")}
        </button>
    `);

    await installControllers(page);

    await page.locator('[data-controller="tooltip"]').hover();

    await expect(page.locator('[data-slot="tooltip"]')).toContainText("Hello tooltip");
    await expect(page.locator('[data-slot="tooltip"]')).toHaveAttribute("role", "tooltip");
    await expect(page.locator('[data-slot="tooltip"]')).toHaveAttribute("data-hotwire-top-layer", "");
    await expect(page.locator('template [data-tooltip-surface]')).toHaveCount(0);
    expect(await page.locator("template").evaluate((template) => template.content.querySelector("[data-tooltip-surface]")?.textContent)).toContain("Hello tooltip");
});

test("supports an application-styled standalone template without package slots or an arrow", async ({ page }) => {
    await page.setContent(`
        <button data-controller="tooltip">
            Hover me
            <template data-tooltip-target="template">
                <aside class="app-tooltip" data-theme="forest">Custom help</aside>
            </template>
        </button>
    `);
    await installControllers(page);

    await page.locator("button").hover();

    const tooltip = page.locator("body > .app-tooltip");
    await expect(tooltip).toContainText("Custom help");
    await expect(tooltip).toHaveAttribute("role", "tooltip");
    await expect(tooltip).toHaveAttribute("data-theme", "forest");
    await expect(tooltip).not.toHaveAttribute("data-slot", /.+/);
    await expect(tooltip.locator("[data-tooltip-arrow]")).toHaveCount(0);
});

test("opens on focus and closes on Escape", async ({ page }) => {
    await page.setContent(`
        <button data-controller="tooltip">
            Focus me
            ${tooltipTemplate("Focused tooltip")}
        </button>
    `);

    await installControllers(page);

    const button = page.locator('[data-controller="tooltip"]');

    await button.focus();
    await expect(page.locator('[data-slot="tooltip"]')).toContainText("Focused tooltip");
    await expect(button).toHaveAttribute("aria-describedby", /hw-tooltip-/);

    await page.keyboard.press("Escape");
    await expect(page.locator('[data-slot="tooltip"]')).toHaveCount(0);
    await expect(button).not.toHaveAttribute("aria-describedby", /hw-tooltip-/);
});

test("manual tooltips open only by action, restart their deadline and close without moving focus", async ({ page }) => {
    await page.clock.install();
    await page.setContent(`
        <button data-controller="tooltip" data-tooltip-manual-value="true" data-tooltip-auto-close-after-value="2000"
            data-tooltip-motion-value="none" data-action="confirm->tooltip#show dismiss->tooltip#hide">
            Copy ${tooltipTemplate("Copied")}
        </button>
    `);
    await installControllers(page);
    const button = page.getByRole("button", { name: "Copy" });
    const tooltip = page.getByRole("tooltip");

    await button.hover();
    await page.clock.runFor(100);
    await expect(tooltip).toHaveCount(0);
    await button.focus();
    await page.clock.runFor(100);
    await expect(tooltip).toHaveCount(0);
    await button.click();
    await expect(tooltip).toHaveCount(0);

    await button.dispatchEvent("confirm");
    await expect(tooltip).toHaveAttribute("data-state", "open");
    const clone = await tooltip.elementHandle();
    await page.clock.runFor(1200);
    await button.dispatchEvent("confirm");
    await page.clock.runFor(1200);
    await expect(tooltip).toHaveAttribute("data-state", "open");
    expect(await clone.evaluate((node) => node.isConnected)).toBe(true);
    await expect(tooltip).toHaveCount(1);

    await page.clock.runFor(1000);
    await expect(tooltip).toHaveCount(0);
    await expect(button).toBeFocused();
    await expect(button).not.toHaveAttribute("aria-describedby");

    await button.dispatchEvent("confirm");
    await expect(tooltip).toHaveAttribute("data-state", "open");
    await button.dispatchEvent("dismiss");
    await expect(tooltip).toHaveCount(0);
});

test("replacing a manual tooltip source while it is open clears the old auto-close deadline", async ({ page }) => {
    await page.clock.install();
    await page.setContent(`
        <button data-controller="tooltip" data-tooltip-manual-value="true" data-tooltip-auto-close-after-value="2000"
            data-tooltip-motion-value="none" data-action="confirm->tooltip#show">
            Copy ${tooltipTemplate("Old confirmation")}
        </button>
    `);
    await installControllers(page);
    const button = page.getByRole("button", { name: "Copy" });
    const tooltip = page.getByRole("tooltip");
    await button.dispatchEvent("confirm");
    await expect(tooltip).toHaveText("Old confirmation");
    await page.clock.runFor(1000);

    await button.locator("template").evaluate((template) => {
        const replacement = template.cloneNode(true);
        replacement.content.firstElementChild.textContent = "New confirmation";
        template.replaceWith(replacement);
    });
    await expect(tooltip).toHaveCount(0);
    await button.dispatchEvent("confirm");
    await expect(tooltip).toHaveText("New confirmation");
    await page.clock.runFor(1200);
    await expect(tooltip).toHaveAttribute("data-state", "open");

    await page.clock.runFor(1000);
    await expect(tooltip).toHaveCount(0);
    await button.dispatchEvent("confirm");
    await expect(tooltip).toHaveAttribute("data-state", "open");
    await page.evaluate(() => document.dispatchEvent(new Event("turbo:before-cache")));
    await expect(tooltip).toHaveCount(0);
    await page.clock.runFor(2000);
    await expect(tooltip).toHaveCount(0);
});

test("auto-close leaves hover tooltips and manual tooltips with an invalid duration open", async ({ page }) => {
    await page.clock.install();
    await page.setContent(`
        <button data-controller="tooltip" data-tooltip-auto-close-after-value="2000" data-tooltip-motion-value="none">
            Help ${tooltipTemplate("Help text")}
        </button>
        <button data-controller="tooltip" data-tooltip-manual-value="true" data-tooltip-auto-close-after-value="Infinity"
            data-tooltip-motion-value="none" data-action="confirm->tooltip#show">
            Copy ${tooltipTemplate("Copied")}
        </button>
    `);
    await installControllers(page);

    await page.getByRole("button", { name: "Help" }).focus();
    const tooltip = page.getByRole("tooltip");
    await expect(tooltip).toHaveText("Help text");
    await page.clock.runFor(2500);
    await expect(tooltip).toHaveText("Help text");
    await page.keyboard.press("Escape");
    await expect(tooltip).toHaveCount(0);

    await page.getByRole("button", { name: "Copy" }).dispatchEvent("confirm");
    await expect(tooltip).toHaveText("Copied");
    await page.clock.runFor(2500);
    await expect(tooltip).toHaveText("Copied");
});

test("copy confirmation inside a mobile overlay restores the icon and preserves the button and template", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.clock.install();
    await page.setContent(`
        <div data-controller="sidebar" data-sidebar-open-value="true" data-sidebar-persist-value="false" data-state="expanded">
            <button id="sidebar-trigger" data-slot="sidebar-trigger" data-action="sidebar#toggle">Toggle</button>
            <div data-slot="sidebar" data-sidebar-target="modal" data-sidebar-collapsible="offcanvas"
                 data-state="expanded" data-mobile-state="closed" data-motion="none" hidden inert>
                <div data-slot="sidebar-backdrop" data-sidebar-target="backdrop"></div>
                <div data-slot="sidebar-container" data-sidebar-target="dialog">
                    <div data-controller="copy-to-clipboard" data-copy-to-clipboard-success-content-value="✓">
                        <input type="text" readonly value="https://example.test/invite"
                            data-copy-to-clipboard-target="source">
                        <button aria-label="Copy link" data-copy-to-clipboard-target="button" data-controller="tooltip"
                            data-tooltip-manual-value="true" data-tooltip-auto-close-after-value="2000"
                            data-tooltip-motion-value="none"
                            data-action="copy-to-clipboard#copy copy-to-clipboard:copied->tooltip#show">
                            <span aria-hidden="true" data-copy-to-clipboard-target="feedback">⧉</span>
                            ${tooltipTemplate("Copied to clipboard")}
                        </button>
                        <span role="status"></span>
                    </div>
                </div>
            </div>
        </div>
    `);
    await page.evaluate(() => {
        window.clipboardWrites = [];
        window.rejectCopy = true;
        Object.defineProperty(navigator, "clipboard", { value: {
            async writeText(value) {
                window.clipboardWrites.push(value);
                if (window.rejectCopy) throw new Error("Clipboard permission denied");
            },
        } });
        document.addEventListener("copy-to-clipboard:copied", () => {
            document.querySelector('[role="status"]').replaceChildren("Copied to clipboard");
        });
    });
    await installControllers(page);

    await page.getByRole("button", { name: "Toggle" }).click();
    const button = page.getByRole("button", { name: "Copy link" });
    const template = await button.locator("template").elementHandle();
    const feedback = button.locator("[data-copy-to-clipboard-target=feedback]");
    const status = page.getByRole("status");
    const tooltip = page.getByRole("tooltip");
    await button.click();
    await expect.poll(() => page.evaluate(() => window.clipboardWrites.length)).toBe(1);
    await expect(tooltip).toHaveCount(0);
    await expect(status).toBeEmpty();
    await expect(feedback).toHaveText("⧉");

    await page.evaluate(() => { window.rejectCopy = false; });
    await button.click();
    await expect(tooltip).toHaveText("Copied to clipboard");
    await expect(status).toHaveText("Copied to clipboard");
    await expect(feedback).toHaveText("✓");
    await expect(button).toBeFocused();
    expect(await template.evaluate((node) => node.isConnected)).toBe(true);
    await page.clock.runFor(1200);

    await button.press("Enter");
    await expect.poll(() => page.evaluate(() => window.clipboardWrites)).toEqual(Array(3).fill("https://example.test/invite"));
    await page.clock.runFor(1200);
    await expect(tooltip).toHaveText("Copied to clipboard");
    await expect(feedback).toHaveText("✓");
    await page.clock.runFor(1000);

    await expect(tooltip).toHaveCount(0);
    await expect(feedback).toHaveText("⧉");
    await expect(button).toBeFocused();
    await expect(page.locator('[data-sidebar-target="modal"]')).toHaveAttribute("data-mobile-state", "open");
});

test("a hover tooltip confirms a copy in place and returns to its label", async ({ page }) => {
    await page.clock.install();
    await page.setContent(`
        <div style="padding: 120px">
            <div data-controller="copy-to-clipboard">
                <input type="text" readonly value="OS-20261204-186-00132" data-copy-to-clipboard-target="source">
                <button aria-label="Copy order number" data-copy-to-clipboard-target="button" data-controller="tooltip"
                    data-tooltip-motion-value="none" data-tooltip-close-delay-value="0"
                    data-action="copy-to-clipboard#copy copy-to-clipboard:copied->tooltip#confirm">
                    Copy
                    ${tooltipTemplate("Copy order number")}
                    <template data-tooltip-target="confirmation">
                        <div data-slot="tooltip">Copied<div data-tooltip-arrow data-slot="tooltip-arrow"></div></div>
                    </template>
                </button>
            </div>
            <a href="#elsewhere">Elsewhere</a>
        </div>
    `);
    await page.evaluate(() => {
        window.clipboardWrites = [];
        Object.defineProperty(navigator, "clipboard", { value: {
            async writeText(value) { window.clipboardWrites.push(value); },
        } });
    });
    await installControllers(page);
    const button = page.getByRole("button", { name: "Copy order number" });
    const tooltip = page.getByRole("tooltip");

    const offCenter = async () => {
        const [anchor, surface] = [await button.boundingBox(), await tooltip.boundingBox()];

        return Math.abs((surface.x + surface.width / 2) - (anchor.x + anchor.width / 2));
    };

    await button.hover();
    await expect(tooltip).toHaveText("Copy order number");
    await expect.poll(offCenter).toBeLessThan(2);
    const surface = await tooltip.elementHandle();

    await button.click();
    await expect(tooltip).toHaveText("Copied");
    expect(await surface.evaluate((node) => node.isConnected)).toBe(true);
    expect(await page.evaluate(() => window.clipboardWrites)).toEqual(["OS-20261204-186-00132"]);
    await expect.poll(offCenter).toBeLessThan(2);

    await page.clock.runFor(2000);
    await expect(tooltip).toHaveText("Copy order number");

    await button.click();
    await expect(tooltip).toHaveText("Copied");
    await page.getByRole("link", { name: "Elsewhere" }).hover();
    await expect(tooltip).toHaveCount(0);

    await expect(button).toBeFocused();
    await page.keyboard.press("Enter");
    await expect(tooltip).toHaveText("Copied");
    await page.clock.runFor(2000);
    await expect(tooltip).toHaveText("Copy order number");
    await page.keyboard.press("Escape");

    await page.mouse.move(1, 1);
    await button.evaluate((node) => node.blur());
    await button.focus();
    await expect(tooltip).toHaveText("Copy order number");
    await page.keyboard.press("Enter");
    await expect(tooltip).toHaveText("Copied");
    await page.clock.runFor(2000);
    await expect(tooltip).toHaveText("Copy order number");
    await expect(button).toBeFocused();

    await page.keyboard.press("Enter");
    await expect(tooltip).toHaveText("Copied");
    await page.keyboard.press("Escape");
    await expect(tooltip).toHaveCount(0);
    await expect(button).toBeFocused();
});

test("shows sidebar icon tooltips only after the sidebar collapses", async ({ page }) => {
    await page.setContent(`
        <div data-controller="sidebar" data-sidebar-open-value="true" data-state="expanded">
            <button data-slot="sidebar-trigger" data-action="click->sidebar#toggle">Toggle</button>
            <div
                data-slot="sidebar"
                data-sidebar-collapsible="icon"
                data-state="expanded"
                data-collapsible=""
            >
                <a
                    href="/components/map"
                    data-slot="sidebar-menu-button"
                    data-controller="tooltip"
                    data-tooltip-side-value="right"
                    data-tooltip-enabled-when-value="[data-slot=sidebar][data-collapsible=icon][data-mobile-state=closed]"
                >
                    <svg></svg>
                    <span>Map</span>
                    ${tooltipTemplate("Map")}
                </a>
            </div>
        </div>
    `);

    await installControllers(page);

    const button = page.locator('[data-slot="sidebar-menu-button"]');

    await button.hover();
    await expect(page.locator('[data-slot="tooltip"]')).toHaveCount(0);

    await page.locator('[data-slot="sidebar-trigger"]').click();
    await expect(page.locator('[data-slot="sidebar"]')).toHaveAttribute("data-collapsible", "icon");

    await button.hover();
    await expect(page.locator('[data-slot="tooltip"]')).toContainText("Map");
    await expect(page.locator('[data-slot="tooltip"]')).toHaveAttribute("data-side", "right");
});

test("does not show an icon-rail tooltip while the mobile sidebar is open", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.setContent(`
        <div data-slot="sidebar" data-collapsible="icon" data-mobile-state="open">
            <button
                data-controller="tooltip"
                data-tooltip-enabled-when-value="[data-slot=sidebar][data-collapsible=icon][data-mobile-state=closed]"
            >
                Map
                ${tooltipTemplate("Map")}
            </button>
        </div>
    `);
    await installControllers(page);

    await page.locator('[data-controller="tooltip"]').hover();

    await expect(page.locator('[data-slot="tooltip"]')).toHaveCount(0);
});

test("finishes an animated close when its enablement condition changes", async ({ page }) => {
    test.setTimeout(10_000);

    await page.setContent(`
        <style>
            [data-slot="tooltip"] { opacity: 1; transition: opacity 50ms linear; }
            [data-slot="tooltip"][data-state="closed"] { opacity: 0; }
        </style>
        <div id="sidebar" data-slot="sidebar" data-collapsible="icon" data-mobile-state="closed">
            <button
                data-controller="tooltip"
                data-tooltip-enabled-when-value="[data-slot=sidebar][data-collapsible=icon][data-mobile-state=closed]"
            >
                Map
                ${tooltipTemplate("Map")}
            </button>
        </div>
    `);
    await installControllers(page);

    await page.locator('[data-controller="tooltip"]').hover();
    await expect(page.locator('body > [data-slot="tooltip"]')).toHaveAttribute("data-state", "open");

    await page.locator("#sidebar").evaluate((sidebar) => {
        sidebar.dataset.collapsible = "";
    });

    await expect(page.locator('body > [data-slot="tooltip"]')).toHaveCount(0);
});

test("Escape closes a tooltip before its mobile Sidebar", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.setContent(`
        <div data-controller="sidebar" data-sidebar-open-value="true" data-sidebar-persist-value="false" data-state="expanded">
            <button id="sidebar-trigger" data-slot="sidebar-trigger" data-action="sidebar#toggle">Toggle</button>
            <div
                data-slot="sidebar"
                data-sidebar-target="modal"
                data-sidebar-collapsible="offcanvas"
                data-state="expanded"
                data-mobile-state="closed"
                data-motion="none"
                hidden inert
            >
                <div data-slot="sidebar-backdrop" data-sidebar-target="backdrop"></div>
                <div data-slot="sidebar-container" data-sidebar-target="dialog">
                    <button id="help" data-controller="tooltip" data-tooltip-motion-value="none">
                        Help
                        ${tooltipTemplate("Sidebar help")}
                    </button>
                </div>
            </div>
        </div>
    `);
    await installControllers(page);

    const sidebar = page.locator('[data-sidebar-target="modal"]');
    const help = page.locator("#help");
    await page.locator("#sidebar-trigger").press("Enter");
    await help.focus();
    await expect(page.locator('[data-slot="tooltip"]')).toContainText("Sidebar help");

    await page.keyboard.press("Escape");

    await expect(page.locator('[data-slot="tooltip"]')).toHaveCount(0);
    await expect(sidebar).toHaveAttribute("data-mobile-state", "open");
    await expect(help).toBeFocused();

    await page.keyboard.press("Escape");
    await expect(sidebar).toHaveAttribute("data-mobile-state", "closed");
});

test("a hover-opened tooltip consumes Escape before its mobile Sidebar", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.setContent(`
        <div data-controller="sidebar" data-sidebar-open-value="true" data-sidebar-persist-value="false" data-state="expanded">
            <button id="sidebar-trigger" data-slot="sidebar-trigger" data-action="sidebar#toggle">Toggle</button>
            <div
                data-slot="sidebar"
                data-sidebar-target="modal"
                data-sidebar-collapsible="offcanvas"
                data-state="expanded"
                data-mobile-state="closed"
                data-motion="none"
                hidden inert
            >
                <div data-slot="sidebar-backdrop" data-sidebar-target="backdrop"></div>
                <div data-slot="sidebar-container" data-sidebar-target="dialog">
                    <button id="focused">Focused control</button>
                    <button id="help" data-controller="tooltip" data-tooltip-motion-value="none">
                        Help
                        ${tooltipTemplate("Sidebar help")}
                    </button>
                </div>
            </div>
        </div>
    `);
    await installControllers(page);

    const sidebar = page.locator('[data-sidebar-target="modal"]');
    await page.locator("#sidebar-trigger").click();
    await page.locator("#focused").focus();
    await page.locator("#help").hover();
    await expect(page.locator('[data-slot="tooltip"]')).toContainText("Sidebar help");

    await page.keyboard.press("Escape");

    await expect(page.locator('[data-slot="tooltip"]')).toHaveCount(0);
    await expect(sidebar).toHaveAttribute("data-mobile-state", "open");
    await expect(page.locator("#focused")).toBeFocused();
});

test("replacing the source closes the clone and reopens from the current template", async ({ page }) => {
    await page.setContent(`
        <button data-controller="tooltip" data-tooltip-motion-value="none">
            Help
            ${tooltipTemplate("Current help")}
        </button>
    `);
    await installControllers(page);

    const trigger = page.locator('[data-controller="tooltip"]');
    await trigger.focus();
    await expect(page.locator('[data-slot="tooltip"]')).toContainText("Current help");

    await trigger.locator("template").evaluate((template) => {
        const replacement = document.createElement("template");
        replacement.dataset.tooltipTarget = "template";
        replacement.innerHTML = `
            <div data-tooltip-surface data-slot="tooltip" data-state="closed" hidden inert>
                Updated help
                <div data-tooltip-arrow data-slot="tooltip-arrow"></div>
            </div>
        `;
        template.replaceWith(replacement);
    });

    await expect(page.locator('[data-slot="tooltip"]')).toContainText("Updated help");
    await expect(trigger).toHaveAttribute("aria-describedby", /hw-tooltip-/);
});

test("an inert parent closes the tooltip without disconnecting its trigger", async ({ page }) => {
    await page.setContent(`
        <div id="overlay-content">
            <button data-controller="tooltip" data-tooltip-motion-value="none">
                Help
                ${tooltipTemplate("Overlay help")}
            </button>
        </div>
    `);
    await installControllers(page);

    const trigger = page.locator('[data-controller="tooltip"]');
    await trigger.hover();
    await expect(page.locator('[data-slot="tooltip"]')).toContainText("Overlay help");

    await page.locator("#overlay-content").evaluate((element) => { element.inert = true; });

    await expect(page.locator('[data-slot="tooltip"]')).toHaveCount(0);
    await expect(trigger).toHaveCount(1);
    await expect(trigger).not.toHaveAttribute("aria-describedby", /hw-tooltip-/);
});

test("mobile sidebar preserves desktop state and closes synchronously for Turbo cache", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.setContent(`
        <style>
            [hidden] { display: none !important; }
            [data-slot="sidebar-container"] { opacity: 0; transition: opacity 10s linear; }
            [data-slot="sidebar"][data-mobile-state="open"] > [data-slot="sidebar-container"] { opacity: 1; }
        </style>
        <div
            data-controller="sidebar"
            data-sidebar-open-value="true"
            data-sidebar-persist-value="false"
            data-sidebar-lock-scroll-class="overflow-hidden"
            data-action="turbo:before-cache@window->sidebar#closeForCache"
            data-state="expanded"
        >
            <button id="sidebar-trigger" data-slot="sidebar-trigger" data-action="sidebar#toggle" aria-expanded="false">Toggle</button>
            <div
                data-slot="sidebar"
                data-sidebar-target="modal"
                data-sidebar-collapsible="offcanvas"
                data-state="expanded"
                data-mobile-state="closed"
                data-motion="none"
                hidden inert
            >
                <div data-slot="sidebar-backdrop" data-sidebar-target="backdrop" data-action="click->sidebar#clickOutside"></div>
                <div data-slot="sidebar-container" data-sidebar-target="dialog"><a href="#inside">Inside</a></div>
            </div>
        </div>
    `);

    await installControllers(page);

    const trigger = page.locator("#sidebar-trigger");
    const sidebar = page.locator('[data-sidebar-target="modal"]');

    await trigger.click();
    await expect(sidebar).toHaveAttribute("data-mobile-state", "open");
    await expect(sidebar).toHaveAttribute("data-state", "expanded");
    await expect(sidebar).not.toHaveAttribute("hidden", "");
    await expect(sidebar).not.toHaveAttribute("inert", "");
    await expect(trigger).toHaveAttribute("aria-expanded", "true");
    await expect(page.locator("body")).toHaveClass(/overflow-hidden/);

    await page.keyboard.press("Escape");
    await expect(sidebar).toHaveAttribute("data-mobile-state", "closed");
    await expect(sidebar).toHaveAttribute("data-state", "expanded");
    await expect(sidebar).toHaveAttribute("hidden", "");
    await expect(trigger).toBeFocused();

    await sidebar.evaluate((element) => {
        element.dataset.motion = "default";
    });
    await trigger.click();
    await expect(sidebar).toHaveAttribute("data-mobile-state", "open");
    await expect.poll(async () => sidebar.locator('[data-sidebar-target="dialog"]').evaluate((element) => element.getAnimations().some((animation) => (animation.currentTime ?? 0) > 100))).toBe(true);

    const cachedState = await page.evaluate(() => {
        window.dispatchEvent(new CustomEvent("turbo:before-cache"));
        const element = document.querySelector('[data-sidebar-target="modal"]');

        return {
            mobileState: element.dataset.mobileState,
            desktopState: element.dataset.state,
            hidden: element.hidden,
            inert: element.hasAttribute("inert"),
            scrollLocked: document.body.classList.contains("overflow-hidden"),
        };
    });

    expect(cachedState).toEqual({
        mobileState: "closed",
        desktopState: "expanded",
        hidden: true,
        inert: false,
        scrollLocked: false,
    });
});

test("desktop sidebar stays visible with closed mobile presence through a Turbo morph", async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 720 });
    await page.setContent(`
        <div
            id="sidebar-root"
            data-controller="sidebar"
            data-sidebar-open-value="true"
            data-sidebar-persist-value="false"
            data-state="expanded"
        >
            <button data-slot="sidebar-trigger" data-action="sidebar#toggle">Toggle</button>
            <div
                id="sidebar-surface"
                data-slot="sidebar"
                data-sidebar-target="modal"
                data-sidebar-collapsible="offcanvas"
                data-state="expanded"
                data-mobile-state="closed"
                data-motion="none"
                hidden inert
            >
                <div data-slot="sidebar-backdrop" data-sidebar-target="backdrop"></div>
                <div data-slot="sidebar-container" data-sidebar-target="dialog">
                    <p id="sidebar-content">Initial sidebar</p>
                </div>
            </div>
        </div>
    `);

    await page.addScriptTag({ path: "node_modules/@hotwired/turbo/dist/turbo.es2017-umd.js" });
    await installControllers(page);

    const sidebar = page.locator("#sidebar-surface");
    await expect(sidebar).toHaveAttribute("data-state", "expanded");
    await expect(sidebar).toHaveAttribute("data-mobile-state", "closed");
    await expect(sidebar).not.toHaveAttribute("hidden", "");
    await expect(sidebar).not.toHaveAttribute("inert", "");

    await page.evaluate(() => {
        const replacement = document.createElement("div");
        replacement.id = "sidebar-surface";
        replacement.setAttribute("data-slot", "sidebar");
        replacement.setAttribute("data-sidebar-target", "modal");
        replacement.setAttribute("data-sidebar-collapsible", "offcanvas");
        replacement.setAttribute("data-state", "expanded");
        replacement.setAttribute("data-mobile-state", "open");
        replacement.setAttribute("data-presence", "leaving");
        replacement.setAttribute("data-motion", "default");
        replacement.setAttribute("hidden", "");
        replacement.setAttribute("inert", "");
        replacement.innerHTML = `
            <div data-slot="sidebar-backdrop" data-sidebar-target="backdrop"></div>
            <div data-slot="sidebar-container" data-sidebar-target="dialog">
                <p id="sidebar-content">Morphed sidebar</p>
            </div>
        `;

        window.Turbo.morphElements(document.querySelector("#sidebar-surface"), replacement);
    });

    await expect(sidebar).toHaveAttribute("data-state", "expanded");
    await expect(sidebar).toHaveAttribute("data-mobile-state", "closed");
    await expect(sidebar).toHaveAttribute("data-motion", "default");
    expect(await sidebar.getAttribute("data-presence")).toBeNull();
    await expect(sidebar).not.toHaveAttribute("hidden", "");
    await expect(sidebar).not.toHaveAttribute("inert", "");
    await expect(sidebar).toContainText("Morphed sidebar");
});

async function installControllers(page) {
    await page.addStyleTag({ content: '[data-hotwire-top-layer][popover] { border: 0; inset: auto; margin: 0; }' });
    await page.addScriptTag({ path: "node_modules/@hotwired/stimulus/dist/stimulus.umd.js" });
    await page.addScriptTag({ path: "node_modules/@floating-ui/core/dist/floating-ui.core.umd.min.js" });
    await page.addScriptTag({ path: "node_modules/@floating-ui/dom/dist/floating-ui.dom.umd.min.js" });
    await page.addScriptTag({ content: await browserControllersScript() });
    await page.evaluate(() => {
        window.StimulusApplication = window.Stimulus.Application.start();
        window.StimulusApplication.register("copy-to-clipboard", window.CopyToClipboardController);
        window.StimulusApplication.register("sidebar", window.SidebarController);
        window.StimulusApplication.register("tooltip", window.TooltipController);
    });
}

async function browserControllersScript() {
    const copy = (await readFile("resources/js/controllers/copy_to_clipboard_controller.js", "utf8"))
        .replace('import { Controller } from "@hotwired/stimulus";', "")
        .replace("export default class extends Controller", "class CopyToClipboardController extends Controller");
    const composition = (await readFile("resources/js/controllers/_composition.js", "utf8"))
        .replace("export function isComposing", "function isComposing");
    const focusTrap = (await readFile("resources/js/controllers/_focus_trap.js", "utf8"))
        .replace(/import \{[^}]*\} from "\.\/_composition\.js";\s*/, "")
        .replace(/^export /gm, "");

    const overlay = (await readFile("resources/js/controllers/_overlay.js", "utf8"))
        .replace(/import \{[^}]*\} from "\.\/_composition\.js";\s*/, "")
        .replace(/import \{[^}]*\} from "\.\/_focus_trap\.js";\s*/, "")
        .replace(/import \{[^}]*\} from "\.\/_overlay_stack\.js";\s*/, "")
        .replace(/import \{[^}]*\} from "\.\/_presence\.js";\s*/, "")
        .replace(/import \{[^}]*\} from "\.\/_top_layer\.js";\s*/, "")
        .replace("export function createOverlay", "function createOverlay");

    const overlayStack = (await readFile("resources/js/controllers/_overlay_stack.js", "utf8"))
        .replace("export function registerOverlay", "function registerOverlay")
        .replace("export function unregisterOverlay", "function unregisterOverlay")
        .replace("export function activateTopOverlay", "function activateTopOverlay")
        .replace("export function isTopOverlay", "function isTopOverlay")
        .replace("export function overlayPosition", "function overlayPosition");

    const topLayer = (await readFile("resources/js/controllers/_top_layer.js", "utf8"))
        .replace("export function createTopLayer", "function createTopLayer");

    const sidebar = (await readFile("resources/js/controllers/sidebar_controller.js", "utf8"))
        .replace('import { Controller } from "@hotwired/stimulus";', "")
        .replace(/import \{[^}]*\} from "\.\/_composition\.js";\s*/, "")
        .replace(/import \{[^}]*\} from "\.\/_overlay\.js";\s*/, "")
        .replace("export default class extends Controller", "class SidebarController extends Controller");

    const tooltip = (await readFile("resources/js/controllers/tooltip_controller.js", "utf8"))
        .replace('import { Controller } from "@hotwired/stimulus";', "")
        .replace(/import \{[^}]*\} from "\.\/_composition\.js";\s*/, "")
        .replace(/import \{[^}]*\} from "\.\/_floating\.js";\s*/, "")
        .replace(/import \{[^}]*\} from "\.\/_presence\.js";\s*/, "")
        .replace(/import \{[^}]*\} from "\.\/_top_layer\.js";\s*/, "")
        .replace("export default class extends Controller", "class TooltipController extends Controller");

    const floating = (await readFile("resources/js/controllers/_floating.js", "utf8"))
        .replace(/import \{[^}]*\} from "@floating-ui\/dom";\s*/, "")
        .replace("export function createFloating", "function createFloating");

    const presence = (await readFile("resources/js/controllers/_presence.js", "utf8"))
        .replace("export function createPresence", "function createPresence");

    return `
        const { Controller } = window.Stimulus;
        const { arrow, autoUpdate, computePosition, flip, hide, offset, shift, size } = window.FloatingUIDOM;
        ${composition}
        ${focusTrap}
        ${overlayStack}
        ${topLayer}
        ${presence}
        ${overlay}
        ${floating}
        ${copy}
        ${sidebar}
        ${tooltip}
        window.CopyToClipboardController = CopyToClipboardController;
        window.SidebarController = SidebarController;
        window.TooltipController = TooltipController;
    `;
}

function tooltipTemplate(content) {
    return `
        <template data-tooltip-target="template">
            <div data-tooltip-surface data-slot="tooltip" data-state="closed" data-motion="default" role="tooltip" hidden inert>
                ${content}
                <div data-tooltip-arrow data-slot="tooltip-arrow"></div>
            </div>
        </template>
    `;
}
