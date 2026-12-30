import { expect, test, type Page } from "@playwright/test";

import { PATH } from "../support/picks";

/** Where things begin and end that are meant to stand under each other. */
const left = async (page: Page, selector: string) => {
	const box = await page.locator(selector).first().boundingBox();
	expect(box, selector).not.toBeNull();
	return Math.round(box?.x ?? 0);
};
const top = async (page: Page, selector: string) => {
	const box = await page.locator(selector).first().boundingBox();
	expect(box, selector).not.toBeNull();
	return Math.round(box?.y ?? 0);
};

test.describe("what belongs together starts on one line", () => {
	test("the search field is under the title of its page", async ({ page }) => {
		await page.goto("/search");
		const field = await left(page, "main form");
		// The title is moved a little, so that its ink and not its box is on the line.
		expect(Math.abs(field - (await left(page, "h1")))).toBeLessThanOrEqual(6);
	});

	test("the text of an article starts level with what is beside it", async ({ page }) => {
		await page.setViewportSize({ width: 1440, height: 900 });
		await page.goto(PATH.blocks);
		const text = await top(page, ".prose > :not(style, link, script)");
		const outline = await top(page, ".branched-menu");
		expect(Math.abs(text - outline)).toBeLessThan(48);
		const margin = await page
			.locator(".prose > :not(style, link, script)")
			.first()
			.evaluate((el) => getComputedStyle(el).marginBlockStart);
		expect(margin).toBe("0px");
	});

	for (const width of [390, 820, 1440]) {
		test(`every block keeps to the column at ${width}px`, async ({ page }) => {
			await page.setViewportSize({ width, height: 900 });
			await page.goto(PATH.blocks);
			const out = await page.evaluate(() => {
				const prose = document.querySelector(".prose");
				const column = prose?.getBoundingClientRect();
				if (!prose || !column) {
					return ["no text"];
				}
				// On a phone the pictures go to the edges of the screen instead, and right to them, but
				// for one that is narrower than it. One of unknown width counts as wide, as in Prose.astro.
				const isPhone = innerWidth < 640;
				return [...prose.children]
					.filter((block) => {
						const box = block.getBoundingClientRect();
						const isWide =
							block.matches(".kg-gallery-card") ||
							(block.matches("img") &&
								Number(block.getAttribute("width") ?? Infinity) >= innerWidth);
						if (isPhone && isWide) {
							return box.left !== 0 || box.right !== innerWidth;
						}
						return box.width > 0 && (box.left < column.left - 1 || box.right > column.right + 1);
					})
					.map((block) => `${block.tagName}.${block.className}`);
			});
			expect(out).toEqual([]);
			expect(
				await page.evaluate(() => document.documentElement.scrollWidth - innerWidth),
			).toBeLessThanOrEqual(0);
		});
	}
});
