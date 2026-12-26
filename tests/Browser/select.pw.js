import { expect, test } from "@playwright/test";
import { execFileSync } from "node:child_process";

test("native select skips disabled options with the keyboard and omits them from submission", async ({ page }) => {
    const html = execFileSync(process.env.PHP_BINARY ?? "php", ["tests/Browser/fixtures/render_control.php", "select"]).toString();
    await page.route("https://example.test/**", route => route.fulfill({ contentType: "text/html", body: html }));
    await page.goto("https://example.test/");

    const price = page.getByRole("combobox", { name: "Price" });
    await expect(price).toHaveValue("");
    await price.press("ArrowDown");
    await expect(price).toHaveValue("0");
    await price.press("ArrowDown");
    await expect(price).toHaveValue("2");
    await price.press("ArrowUp");
    await expect(price).toHaveValue("0");
    await expect(page.locator('[name="retired"]')).toHaveValue("0");

    const sent = page.waitForRequest("https://example.test/submit");
    await page.getByRole("button", { name: "Send" }).press("Enter");
    const body = new URLSearchParams((await sent).postData());
    expect([...body]).toEqual([["price", "0"], ["ids[]", "0"], ["ids[]", "2"]]);
});
