import { expect, test, type Page } from "@playwright/test";

import { ARTICLE } from "./helpers";

/** How many files of a font family the page has fetched. */
async function countFonts(page: Page, family: string) {
	const loaded = await page.evaluate(async () => {
		await document.fonts.ready;
		return [...document.fonts].filter((f) => f.status === "loaded").map((f) => f.family);
	});
	return loaded.filter((name) => name.includes(family)).length;
}

test.describe("fonts", () => {
	test("an English page has Geist, and nothing of the Chinese font", async ({ page }) => {
		await page.goto("/");
		await expect.poll(() => countFonts(page, "Geist")).toBeGreaterThan(0);
		expect(await page.content()).not.toContain("Noto Sans SC");
	});

	test("Chinese text is set in Noto Sans SC, from a few of its pieces", async ({ page }) => {
		await page.goto(`/search?q=${encodeURIComponent("你好设计")}`);
		await expect.poll(() => countFonts(page, "Noto Sans SC")).toBeGreaterThan(0);
		expect(await countFonts(page, "Noto Sans SC")).toBeLessThan(10);
	});
});

test("a code block shows the logo and the name of its language", async ({ page }) => {
	await page.goto(ARTICLE);
	const header = page.locator(".code-header").first();
	await expect(header.locator(".code-logo")).toBeVisible();
	await expect(header).toHaveText(/^(?:TypeScript|JSON|Bash|CSS)$/u);
});

test("a pressed link dims and has no box behind it", async ({ page, isMobile }) => {
	test.skip(isMobile, "the mouse is not there on a phone");
	await page.goto("/");
	const link = page.getByRole("link", { name: "All writing" });
	await link.scrollIntoViewIfNeeded();
	await link.hover();
	await page.mouse.down();
	await expect(link).toHaveCSS("opacity", "0.6");
	const paint = await link.evaluate((el) =>
		getComputedStyle(el).getPropertyValue("--color-overlay-pressed"),
	);
	expect(paint.trim()).toBe("transparent");
	await page.mouse.move(0, 0);
	await page.mouse.up();
});
