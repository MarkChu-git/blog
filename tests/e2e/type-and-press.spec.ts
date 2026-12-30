import { expect, test, type Page } from "@playwright/test";

import { ARTICLE } from "./helpers";

/** How many files of a font family the page has fetched. The Chinese ones serve three weights each. */
async function countFonts(page: Page, family: string) {
	const loaded = await page.evaluate(async () => {
		await document.fonts.ready;
		return [...document.fonts]
			.filter((f) => f.status === "loaded")
			.map((f) => ({ name: f.family, piece: f.unicodeRange }));
	});
	return new Set(loaded.filter(({ name }) => name.includes(family)).map(({ piece }) => piece)).size;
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

	test("Chinese is drawn in the weights that match Geist, from files fetched once", async ({
		page,
	}) => {
		await page.goto("/zh/posts/inkstone-from-scratch-part-2");
		await expect.poll(() => countFonts(page, "Noto Sans SC")).toBeGreaterThan(0);
		const { weights, files } = await page.evaluate(async () => {
			await document.fonts.ready;
			return {
				weights: [...document.fonts]
					.filter((f) => f.status === "loaded" && f.family.includes("Noto Sans SC"))
					.map((f) => Number(f.weight)),
				// A weight may ask for a file that is there already: the browser's cache sends nothing.
				files: performance
					.getEntriesByType("resource")
					.filter((entry) => entry instanceof PerformanceResourceTiming && entry.transferSize > 0)
					.map(({ name }) => name)
					.filter((name) => name.includes("noto-sans-sc") && name.includes(".woff2")),
			};
		});
		expect([...new Set(weights)].toSorted((a, b) => a - b)).toStrictEqual([450, 569, 660]);
		expect(files.length).toBeGreaterThan(0);
		expect(new Set(files).size).toBe(files.length);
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
