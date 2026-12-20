import { expect, test } from "@playwright/test";

import { ROUTES } from "./routes";

// Every public route carries the metadata search engines and link previews need.
for (const path of ROUTES) {
	test.describe(path, () => {
		test("has a title, description, canonical URL and language", async ({ page }) => {
			const res = await page.goto(path);
			expect(res?.status()).toBe(200);
			const title = await page.title();
			expect(title.trim().length).toBeGreaterThan(3);
			await expect(page.locator('meta[name="description"]')).toHaveAttribute("content", /.{10,}/u);
			await expect(page.locator("html")).toHaveAttribute("lang", /^[a-z]{2}/u);
			await expect(page.locator('meta[name="viewport"]')).toHaveAttribute(
				"content",
				/width=device-width/u,
			);
			const canonical = await page.locator('link[rel="canonical"]').getAttribute("href");
			expect(canonical).toMatch(/^https?:\/\//u);
		});

		test("has Open Graph and Twitter card tags", async ({ page }) => {
			await page.goto(path);
			await expect(page.locator('meta[property="og:title"]')).toHaveAttribute("content", /.+/u);
			await expect(page.locator('meta[property="og:type"]')).toHaveAttribute("content", /.+/u);
			await expect(page.locator('meta[property="og:url"]')).toHaveAttribute("content", /^https?:/u);
			await expect(page.locator('meta[name="twitter:card"]')).toHaveAttribute("content", /.+/u);
		});

		test("is indexable and has a single h1", async ({ page }) => {
			await page.goto(path);
			// A page without a robots meta is indexable; `getAttribute` would wait for the element.
			const robots = await page.evaluate(
				() => document.querySelector('meta[name="robots"]')?.getAttribute("content") ?? "",
			);
			expect(robots).not.toMatch(/noindex/u);
			await expect(page.locator("h1")).toHaveCount(1);
			const h1 = (await page.locator("h1").textContent()) ?? "";
			expect(h1.trim().length).toBeGreaterThan(0);
		});
	});
}
