import { expect, test } from "@playwright/test";
import { readFile } from "node:fs/promises";
import { compileCssFixture, replacePresetImport } from "../../scripts/css_build_contract.js";

for (const preset of ["nova", "bloom"]) {
    test(`${preset} keeps the icon inside its box whatever the font's line metrics`, async ({ page }) => {
        const css = await compileCssFixture(
            replacePresetImport(await readFile("stubs/resources/css/app.css", "utf8"), preset),
        );
        // Quirks mode drops the line strut that pushes an inline icon down, so the doctype matters here.
        await page.setContent(`<!DOCTYPE html>
            <style>${css}</style>
            <div style="width: 480px; font-family: sans-serif">
                <div data-slot="alert" data-variant="default" role="alert">
                    <span data-slot="alert-icon">
                        <svg data-slot="icon" width="24" height="24" viewBox="0 0 24 24"><circle cx="12" cy="12" r="10" /></svg>
                    </span>
                    <div data-slot="alert-description">Only a description.</div>
                </div>
            </div>
        `);

        const [icon, glyph] = await page.evaluate(() => {
            const box = document.querySelector('[data-slot="alert-icon"]');

            return [box.getBoundingClientRect(), box.querySelector("svg").getBoundingClientRect()].map(
                ({ top, height }) => ({ top, height }),
            );
        });

        expect(glyph).toEqual(icon);
    });
}

for (const preset of ["nova", "bloom"]) {
    test(`${preset} status variants keep AA text contrast in light and dark themes`, async ({ page }) => {
        const css = await compileCssFixture(
            replacePresetImport(await readFile("stubs/resources/css/app.css", "utf8"), preset),
        );
        const alerts = ["default", "destructive", "success", "warning", "info"]
            .map(
                (variant) => `
                <div data-slot="alert" data-variant="${variant}" role="alert">
                    <div data-slot="alert-title">Title</div>
                    <div data-slot="alert-description">Description</div>
                </div>`,
            )
            .join("");
        await page.setContent(`<!DOCTYPE html>
            <style>${css}</style>
            <section data-theme="light" class="bg-background">${alerts}</section>
            <section data-theme="dark" class="bg-background">${alerts}</section>
        `);

        const results = await page.evaluate(() => {
            const canvas = document.createElement("canvas");
            canvas.width = canvas.height = 1;
            const context = canvas.getContext("2d", { colorSpace: "srgb", willReadFrequently: true });
            // Paint the layers in order so translucent text and surfaces blend as the browser shows them.
            const paint = (colors) => {
                context.globalCompositeOperation = "source-over";
                context.fillStyle = "#fff";
                context.fillRect(0, 0, 1, 1);
                for (const color of colors) {
                    context.fillStyle = color;
                    context.fillRect(0, 0, 1, 1);
                }

                return [...context.getImageData(0, 0, 1, 1).data].slice(0, 3);
            };
            const luminance = (rgb) =>
                rgb
                    .map((channel) => channel / 255)
                    .map((channel) => (channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4))
                    .reduce((sum, channel, index) => sum + channel * [0.2126, 0.7152, 0.0722][index], 0);

            return [...document.querySelectorAll('[data-slot="alert"]')].flatMap((alert) => {
                const section = alert.closest("section");
                const surfaces = [getComputedStyle(section).backgroundColor, getComputedStyle(alert).backgroundColor];

                return ["alert-title", "alert-description"].map((slot) => {
                    const text = alert.querySelector(`[data-slot="${slot}"]`);
                    const [foreground, background] = [
                        paint([...surfaces, getComputedStyle(text).color]),
                        paint(surfaces),
                    ]
                        .map(luminance)
                        .sort((a, b) => b - a);

                    return {
                        case: `${section.dataset.theme} ${alert.dataset.variant} ${slot}`,
                        ratio: Math.round(((foreground + 0.05) / (background + 0.05)) * 100) / 100,
                    };
                });
            });
        });

        expect(results.filter(({ ratio }) => ratio < 4.5)).toEqual([]);
    });
}
