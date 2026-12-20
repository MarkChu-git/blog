import { expect, test } from "@playwright/test";

import { ARTICLE } from "./helpers";

for (const path of ["/", "/posts", ARTICLE, "/projects"]) {
	test(`${path} has title, description and a single h1`, async ({ page }) => {
		await page.goto(path);
		const title = await page.title();
		expect(title.length).toBeGreaterThan(3);
		await expect(page.locator('meta[name="description"]')).toHaveAttribute("content", /.{10,}/u);
		await expect(page.locator("h1")).toHaveCount(1);
		await expect(page.locator("html")).toHaveAttribute("lang", /.+/u);
	});
}

test("the article has Open Graph tags", async ({ page }) => {
	await page.goto(ARTICLE);
	await expect(page.locator('meta[property="og:title"]')).toHaveAttribute("content", /.+/u);
	await expect(page.locator('meta[property="og:type"]')).toHaveAttribute("content", "article");
});

test("the comparison sheet is not indexable", async ({ page }) => {
	await page.goto("/lab");
	await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", /noindex/u);
});
