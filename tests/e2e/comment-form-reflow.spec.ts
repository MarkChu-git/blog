import { expect, test } from "@playwright/test";

import { ARTICLE } from "./helpers";

// The comment form is EmDash's own markup: a two-column grid of text inputs whose tracks cannot
// shrink below an input's intrinsic width. With the text enlarged (WCAG 1.4.4) that used to push
// the whole article sideways.
test.describe("comment form at a large text size", () => {
	for (const width of [1024, 700, 390]) {
		test(`the article needs no horizontal scrolling at 200% text in a ${width}px window`, async ({
			page,
		}) => {
			await page.setViewportSize({ width, height: 768 });
			await page.goto(ARTICLE);
			await page.addStyleTag({ content: "html { font-size: 200% !important; }" });
			await page.getByText("Leave a comment").click();
			await expect(page.locator(".ec-comment-form")).toBeVisible();

			const overflow = await page.evaluate(() => {
				const doc = document.documentElement;
				return doc.scrollWidth - doc.clientWidth;
			});
			expect(overflow).toBeLessThanOrEqual(1);

			const fields = page.locator(".ec-comment-form-field input, .ec-comment-form-field textarea");
			expect(await fields.count()).toBeGreaterThan(0);
			for (const box of await fields.evaluateAll((els) =>
				els.map((el) => el.getBoundingClientRect().right),
			)) {
				expect(box).toBeLessThanOrEqual(width);
			}
		});
	}
});
