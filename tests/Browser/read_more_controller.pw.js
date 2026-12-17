import { expect, test } from "@playwright/test";
import { readControllerSource as readFile } from "./support/controller_source.js";

test.use({ reducedMotion: "no-preference" });

test("clamps before connect and responds to intrinsic content resizing", async ({ page }) => {
    await page.setContent(await fixture());

    const root = page.locator("#preview");
    const viewport = page.locator("#preview-viewport");
    const trigger = page.locator("#preview-trigger");

    await expect.poll(() => viewport.evaluate((element) => element.getBoundingClientRect().height)).toBe(200);
    await expect(trigger).toBeHidden();

    await installController(page);

    await expect(root).toHaveAttribute("data-state", "collapsed");
    await expect(root).toHaveAttribute("data-ready", "");
    await expect(trigger).toBeVisible();
    await expect(viewport).toHaveCSS("max-block-size", "200px");

    await trigger.click();

    await expect(root).toHaveAttribute("data-state", "expanded");
    await expect(trigger).toHaveAttribute("aria-expanded", "true");
    await page.waitForTimeout(120);
    const expandingHeight = await viewport.evaluate((element) => element.getBoundingClientRect().height);
    expect(expandingHeight).toBeGreaterThan(200);
    expect(expandingHeight).toBeLessThan(480);
    await expect(root).toHaveAttribute("data-transitioning", "");
    await expect.poll(() => viewport.evaluate((element) => element.getBoundingClientRect().height)).toBe(480);
    await expect(root).not.toHaveAttribute("data-transitioning", "");
    await expect(viewport).toHaveCSS("max-block-size", "none");
    await expect(viewport).toHaveCSS("overflow", "visible");

    await trigger.click();

    await expect(root).toHaveAttribute("data-state", "collapsed");
    await expect(root).not.toHaveAttribute("data-transitioning", "");
    await expect(viewport).toHaveCSS("max-block-size", "200px");
    await expect(viewport).toHaveCSS("overflow", "hidden");

    await trigger.click();
    await expect(root).not.toHaveAttribute("data-transitioning", "");

    await page.locator("#preview-content").evaluate((element) => {
        element.style.height = "120px";
    });

    await expect(root).toHaveAttribute("data-state", "static");
    await expect(trigger).toBeHidden();
    await expect.poll(() => viewport.evaluate((element) => element.getBoundingClientRect().height)).toBe(120);
});

test("expanded height includes the content outer box", async ({ page }) => {
    await page.setContent(`
        <style>${await readFile("resources/css/structural.css", "utf8")}</style>
        <section
            id="outer-box"
            data-slot="read-more"
            data-controller="read-more"
            data-state="collapsed"
            data-read-more-collapsed-height-value="200"
            style="--read-more-collapsed-height: 200px"
        >
            <div id="outer-box-viewport" data-slot="read-more-viewport" data-state="collapsed" data-read-more-target="viewport">
                <div data-slot="read-more-content" data-read-more-target="content" style="height: 300px; border: 10px solid; margin-bottom: 30px">Content</div>
            </div>
            <button id="outer-box-trigger" data-read-more-target="trigger" data-action="read-more#toggle" hidden>Toggle</button>
        </section>
    `);

    const viewport = page.locator("#outer-box-viewport");
    const requiredHeight = await viewport.evaluate((element) => element.scrollHeight);

    await installController(page);

    await expect(page.locator("#outer-box")).toHaveCSS("--read-more-expanded-height", `${requiredHeight}px`);
    await page.locator("#outer-box-trigger").click();
    await expect(page.locator("#outer-box")).not.toHaveAttribute("data-transitioning", "");
    await expect(viewport).toHaveCSS("overflow", "visible");
});

test("expanded content does not clip positioned descendants", async ({ page }) => {
    await page.setContent(`
        <style>${await readFile("resources/css/structural.css", "utf8")}</style>
        <section
            id="overlay-host"
            data-slot="read-more"
            data-controller="read-more"
            data-state="collapsed"
            data-read-more-collapsed-height-value="200"
            style="--read-more-collapsed-height: 200px"
        >
            <div id="overlay-viewport" data-slot="read-more-viewport" data-state="collapsed" data-read-more-target="viewport">
                <div data-slot="read-more-content" data-read-more-target="content" style="position: relative; height: 300px">
                    Content
                    <div id="positioned-menu" style="position: absolute; top: 300px; height: 70px">Menu</div>
                </div>
            </div>
            <button id="overlay-trigger" data-read-more-target="trigger" data-action="read-more#toggle" hidden>Toggle</button>
        </section>
    `);
    await installController(page);
    await page.locator("#overlay-trigger").click();
    await expect(page.locator("#overlay-host")).not.toHaveAttribute("data-transitioning", "");

    const boxes = await page.locator("#overlay-viewport").evaluate((viewport) => {
        const menu = document.querySelector("#positioned-menu");

        return {
            overflow: getComputedStyle(viewport).overflow,
            viewportBottom: viewport.getBoundingClientRect().bottom,
            menuBottom: menu.getBoundingClientRect().bottom,
        };
    });

    expect(boxes.overflow).toBe("visible");
    expect(boxes.menuBottom).toBeGreaterThan(boxes.viewportBottom);
});

test("ignores unrelated infinite animations when settling expansion", async ({ page }) => {
    await page.setContent(`
        <style>
            ${await readFile("resources/css/structural.css", "utf8")}
            @keyframes unrelated-pulse { from { opacity: .99 } to { opacity: 1 } }
            #animated-viewport { animation: unrelated-pulse 100ms infinite alternate; }
        </style>
        <section
            id="animated-host"
            data-slot="read-more"
            data-controller="read-more"
            data-state="collapsed"
            data-read-more-collapsed-height-value="200"
            style="--read-more-collapsed-height: 200px"
        >
            <div id="animated-viewport" data-slot="read-more-viewport" data-state="collapsed" data-read-more-target="viewport">
                <div data-read-more-target="content" style="height: 600px">Content</div>
            </div>
            <button id="animated-trigger" data-read-more-target="trigger" data-action="read-more#toggle" hidden>Toggle</button>
        </section>
    `);
    await installController(page);
    await page.locator("#animated-trigger").click();

    await page.waitForTimeout(120);
    await expect(page.locator("#animated-host")).toHaveAttribute("data-transitioning", "");
    const transitionProperties = await page.locator("#animated-viewport").evaluate((element) =>
        element
            .getAnimations()
            .map((animation) => animation.transitionProperty)
            .filter(Boolean),
    );
    expect(transitionProperties.some((property) => ["max-block-size", "max-height"].includes(property))).toBe(true);

    await expect(page.locator("#animated-host")).not.toHaveAttribute("data-transitioning", "", { timeout: 1500 });
    await expect(page.locator("#animated-viewport")).toHaveCSS("max-block-size", "none");
    await expect(page.locator("#animated-viewport")).toHaveCSS("overflow", "visible");
});

test("interrupts expansion from the current rendered height", async ({ page }) => {
    await page.setContent(await fixture());
    await installController(page);
    const viewport = page.locator("#preview-viewport");
    const trigger = page.locator("#preview-trigger");

    await trigger.click();
    await page.waitForTimeout(150);
    const heights = await page.evaluate(() => {
        const viewport = document.querySelector("#preview-viewport");
        const trigger = document.querySelector("#preview-trigger");
        const midExpand = viewport.getBoundingClientRect().height;
        trigger.click();

        return {
            midExpand,
            afterCollapse: viewport.getBoundingClientRect().height,
        };
    });

    expect(Math.abs(heights.afterCollapse - heights.midExpand)).toBeLessThan(5);
    await expect(page.locator("#preview")).not.toHaveAttribute("data-transitioning", "");
    await expect.poll(() => viewport.evaluate((element) => element.getBoundingClientRect().height)).toBe(200);
});

test("applies an external expanded value change during motion", async ({ page }) => {
    await page.setContent(await fixture());
    await installController(page);

    await page.locator("#preview-trigger").click();
    await page.waitForTimeout(100);
    await page.locator("#preview").evaluate((element) => {
        element.setAttribute("data-read-more-expanded-value", "false");
    });

    await expect(page.locator("#preview")).toHaveAttribute("data-state", "collapsed");
    await expect(page.locator("#preview-trigger")).toHaveAttribute("aria-expanded", "false");
    await expect(page.locator("#preview")).not.toHaveAttribute("data-transitioning", "");
});

test("does not let an old transition settle a new transition after reconnect", async ({ page }) => {
    await page.setContent(await fixture());
    await installController(page);

    const result = await page.evaluate(async () => {
        const nextTask = () => new Promise((resolve) => setTimeout(resolve, 0));
        const twoFrames = () =>
            new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
        let resolveOld;
        let resolveNew;
        const oldFinished = new Promise((resolve) => (resolveOld = resolve));
        const newFinished = new Promise((resolve) => (resolveNew = resolve));
        const animation = (finished) => ({
            transitionProperty: "max-height",
            effect: { getComputedTiming: () => ({ endTime: 1000 }) },
            finished,
        });
        const oldAnimation = animation(oldFinished);
        const newAnimation = animation(newFinished);
        const root = document.querySelector("#preview");
        const viewport = document.querySelector("#preview-viewport");
        const trigger = document.querySelector("#preview-trigger");
        const original = window.app.getControllerForElementAndIdentifier(root, "read-more");
        let currentAnimation = oldAnimation;
        viewport.getAnimations = () => [currentAnimation];

        trigger.click();
        await twoFrames();
        root.removeAttribute("data-controller");
        await nextTask();
        await nextTask();

        currentAnimation = newAnimation;
        root.setAttribute("data-controller", "read-more");
        await nextTask();
        await nextTask();
        const reconnected = window.app.getControllerForElementAndIdentifier(root, "read-more");

        trigger.click();
        await twoFrames();
        resolveOld();
        await Promise.resolve();
        await Promise.resolve();
        const transitioning = root.hasAttribute("data-transitioning");
        resolveNew();

        return { sameController: original === reconnected, transitioning };
    });

    expect(result.sameController).toBe(true);
    expect(result.transitioning).toBe(true);
});

test("settles a stalled max-height transition through the safety timeout", async ({ page }) => {
    await page.setContent(
        await fixture('[data-slot="read-more"] { --read-more-motion-duration: 120ms; }'),
    );
    await installController(page);
    await page.locator("#preview-trigger").click();
    await page.waitForTimeout(40);

    const property = await page.locator("#preview-viewport").evaluate((element) => {
        const transition = element
            .getAnimations()
            .find((animation) => ["max-block-size", "max-height"].includes(animation.transitionProperty));
        transition?.pause();

        return transition?.transitionProperty;
    });

    expect(["max-block-size", "max-height"]).toContain(property);
    await expect(page.locator("#preview")).not.toHaveAttribute("data-transitioning", "", { timeout: 500 });
    await expect(page.locator("#preview-viewport")).toHaveCSS("overflow", "visible");
});

test("bases a stalled watchdog on the remaining animation time", async ({ page }) => {
    await page.setContent(await fixture());
    await installController(page);
    await page.locator("#preview-viewport").evaluate((viewport) => {
        viewport.getAnimations = () => [
            {
                transitionProperty: "max-height",
                currentTime: 900,
                playbackRate: 1,
                effect: { getComputedTiming: () => ({ endTime: 1000 }) },
                finished: new Promise(() => {}),
            },
        ];
    });

    await page.locator("#preview-trigger").click();

    await expect(page.locator("#preview")).not.toHaveAttribute("data-transitioning", "", { timeout: 300 });
    await expect(page.locator("#preview-viewport")).toHaveCSS("overflow", "visible");
});

test("keeps waiting when a matching animation has no measurable timing", async ({ page }) => {
    await page.setContent(await fixture());
    await installController(page);
    await page.locator("#preview-viewport").evaluate((viewport) => {
        viewport.getAnimations = () => [
            {
                transitionProperty: "max-height",
                effect: null,
                finished: new Promise((resolve) => setTimeout(resolve, 250)),
            },
        ];
    });

    await page.locator("#preview-trigger").click();
    await page.waitForTimeout(120);

    await expect(page.locator("#preview")).toHaveAttribute("data-transitioning", "");
    await expect(page.locator("#preview")).not.toHaveAttribute("data-transitioning", "", { timeout: 300 });
    await expect(page.locator("#preview-viewport")).toHaveCSS("overflow", "visible");
});

test("does not settle before a custom max-height transition finishes", async ({ page }) => {
    await page.setContent(
        await fixture('[data-slot="read-more"] { --read-more-motion-duration: 1200ms; }'),
    );
    await installController(page);

    await page.locator("#preview-trigger").click();
    await page.waitForTimeout(850);

    await expect(page.locator("#preview")).toHaveAttribute("data-transitioning", "");
    await expect(page.locator("#preview")).not.toHaveAttribute("data-transitioning", "", { timeout: 800 });
    await expect(page.locator("#preview-viewport")).toHaveCSS("overflow", "visible");
});

test("settles without waiting when custom motion duration is zero", async ({ page }) => {
    await page.setContent(
        await fixture('[data-slot="read-more"] { --read-more-motion-duration: 0ms; }'),
    );
    await installController(page);

    await page.locator("#preview-trigger").click();

    await expect(page.locator("#preview")).not.toHaveAttribute("data-transitioning", "", { timeout: 250 });
    await expect(page.locator("#preview-viewport")).toHaveCSS("overflow", "visible");
});

test.describe("reduced motion", () => {
    test.use({ reducedMotion: "reduce" });

    test("overrides a later application viewport duration", async ({ page }) => {
        await page.emulateMedia({ reducedMotion: "reduce" });
        await page.setContent(
            await fixture('[data-slot="read-more-viewport"] { transition-duration: 900ms; }'),
        );

        await expect(page.locator("#preview-viewport")).toHaveCSS("transition-duration", "0s");
    });
});

test("continues expansion when intrinsic content resizes during motion", async ({ page }) => {
    await page.setContent(await fixture());
    await installController(page);
    const root = page.locator("#preview");
    const viewport = page.locator("#preview-viewport");

    await page.locator("#preview-trigger").click();
    await page.waitForTimeout(100);
    await page.locator("#preview-content").evaluate((element) => {
        element.style.height = "600px";
    });
    await page.waitForTimeout(120);

    const height = await viewport.evaluate((element) => element.getBoundingClientRect().height);
    expect(height).toBeGreaterThan(200);
    expect(height).toBeLessThan(600);
    await expect(root).toHaveAttribute("data-transitioning", "");
    await expect(root).not.toHaveAttribute("data-transitioning", "");
    await expect.poll(() => viewport.evaluate((element) => element.getBoundingClientRect().height)).toBe(600);
});

test("refreshes when the viewport target is removed and restored", async ({ page }) => {
    await page.setContent(await fixture());
    await installController(page);
    const root = page.locator("#preview");
    const trigger = page.locator("#preview-trigger");
    const viewport = page.locator("#preview-viewport");

    await viewport.evaluate((element) => element.removeAttribute("data-read-more-target"));

    await expect(root).toHaveAttribute("data-state", "static");
    await expect(root).not.toHaveAttribute("data-transitioning", "");
    await expect(trigger).toBeHidden();

    await viewport.evaluate((element) => element.setAttribute("data-read-more-target", "viewport"));

    await expect(root).toHaveAttribute("data-state", "collapsed");
    await expect(trigger).toBeVisible();
});

test("falls back to static when the content target is removed", async ({ page }) => {
    await page.setContent(await fixture());
    await installController(page);
    const root = page.locator("#preview");

    await expect(root).toHaveAttribute("data-state", "collapsed");

    await page.locator("#preview-content").evaluate((element) => element.remove());

    await expect(root).toHaveAttribute("data-state", "static");
    await expect(root).not.toHaveAttribute("data-transitioning", "");
    await expect(page.locator("#preview-trigger")).toBeHidden();
});

test("refreshes a replacement content target without ResizeObserver", async ({ page }) => {
    await page.addInitScript(() => {
        Object.defineProperty(window, "ResizeObserver", { value: undefined, configurable: true });
    });
    await page.setContent(await fixture());
    await installController(page);
    const root = page.locator("#preview");

    await page.locator("#preview-content").evaluate((element) => {
        const replacement = document.createElement("div");
        replacement.dataset.readMoreTarget = "content";
        replacement.style.height = "480px";
        replacement.textContent = "Replacement";
        element.replaceWith(replacement);
    });

    await expect(root).toHaveAttribute("data-state", "collapsed");
    await expect(root).toHaveCSS("--read-more-expanded-height", "480px");
});

test("keeps instances scoped inside overlays and Turbo Frames", async ({ page }) => {
    const markup = (id) => `
        <section
            id="${id}"
            data-controller="read-more"
            data-state="collapsed"
            data-read-more-collapsed-height-value="100"
        >
            <div data-read-more-target="viewport">
                <div data-read-more-target="content" style="height: 240px">${id}</div>
            </div>
            <button id="${id}-trigger" data-read-more-target="trigger" data-action="read-more#toggle" hidden>Toggle</button>
        </section>
    `;

    await page.setContent(`
        ${markup("isolated")}
        <div data-slot="modal-panel">${markup("modal")}</div>
        <div data-slot="dropdown-menu">${markup("dropdown")}</div>
        <turbo-frame id="details">${markup("frame")}</turbo-frame>
    `);
    await installController(page);

    for (const id of ["isolated", "modal", "dropdown", "frame"]) {
        await expect(page.locator(`#${id}`)).toHaveAttribute("data-state", "collapsed");
        await expect(page.locator(`#${id}`)).toHaveCSS("--read-more-collapsed-height", "100px");
        await expect(page.locator(`#${id}-trigger`)).toBeVisible();
    }

    await page.locator("#modal-trigger").click();

    await expect(page.locator("#modal")).toHaveAttribute("data-state", "expanded");
    await expect(page.locator("#isolated")).toHaveAttribute("data-state", "collapsed");
    await expect(page.locator("#dropdown")).toHaveAttribute("data-state", "collapsed");
    await expect(page.locator("#frame")).toHaveAttribute("data-state", "collapsed");
});

test.describe("without scripting", () => {
    test.use({ javaScriptEnabled: false });

    test("leaves all content visible", async ({ page }) => {
        await page.setContent(await fixture());

        const viewport = page.locator("#preview-viewport");
        const trigger = page.locator("#preview-trigger");

        expect((await viewport.boundingBox())?.height).toBe(480);
        await expect(trigger).toBeHidden();
    });
});

async function fixture(visual = "") {
    const structural = await readFile("resources/css/structural.css", "utf8");

    return `
        <style>${structural}\n${visual}</style>
        <section
            id="preview"
            data-slot="read-more"
            data-controller="read-more"
            data-state="collapsed"
            data-read-more-collapsed-height-value="200"
            data-read-more-expanded-value="false"
            style="--read-more-collapsed-height: 200px"
        >
            <div id="preview-viewport" data-slot="read-more-viewport" data-state="collapsed" data-read-more-target="viewport">
                <div id="preview-content" data-slot="read-more-content" data-read-more-target="content" style="height: 480px">Content</div>
                <div data-slot="read-more-fade" data-read-more-target="fade" hidden></div>
            </div>
            <button
                id="preview-trigger"
                data-slot="read-more-trigger"
                data-read-more-target="trigger"
                data-action="read-more#toggle"
                aria-expanded="false"
                hidden
            >
                <span data-read-more-target="moreLabel">More</span>
                <span data-read-more-target="lessLabel" hidden>Less</span>
            </button>
        </section>
    `;
}

async function installController(page) {
    await page.addScriptTag({ path: "node_modules/@hotwired/stimulus/dist/stimulus.umd.js" });
    await page.addScriptTag({ content: await browserControllerScript() });

    await page.evaluate(() => {
        window.app = window.Stimulus.Application.start();
        window.app.register("read-more", window.ReadMoreController);
    });
}

async function browserControllerScript() {
    const source = await readFile("resources/js/controllers/read_more_controller.js", "utf8");

    return source
        .replace('import { Controller } from "@hotwired/stimulus";', "const { Controller } = window.Stimulus;")
        .replace("export default class extends Controller", "class ReadMoreController extends Controller")
        .concat("\nwindow.ReadMoreController = ReadMoreController;\n");
}
