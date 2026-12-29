import { expect, test } from "@playwright/test";

import { CHECKED_ROUTES } from "./routes";

// Every kind of page carries the metadata search engines and link previews need.
for (const path of CHECKED_ROUTES) {
	test(`${path} says what it is to search engines and link previews`, async ({ page }) => {
		const res = await page.goto(path);
		expect(res?.status()).toBe(200);
		const meta = (name: string) => page.locator(`meta[name="${name}"], meta[property="${name}"]`);

		const title = await page.title();
		expect.soft(title.trim().length, "length of the title").toBeGreaterThan(3);
		await expect.soft(page.locator("html")).toHaveAttribute("lang", /^[a-z]{2}/u);
		await expect
			.soft(page.locator('link[rel="canonical"]'))
			.toHaveAttribute("href", /^https?:\/\//u);
		for (const [name, content] of [
			["description", /.{10,}/u],
			["viewport", /width=device-width/u],
			["og:title", /.+/u],
			["og:type", /.+/u],
			["og:url", /^https?:/u],
			["twitter:card", /.+/u],
		] as const) {
			await expect.soft(meta(name), name).toHaveAttribute("content", content);
		}

		// A page without a robots meta is indexable; `getAttribute` would wait for the element.
		const robots = await page.evaluate(
			() => document.querySelector('meta[name="robots"]')?.getAttribute("content") ?? "",
		);
		expect.soft(robots).not.toMatch(/noindex/u);
		await expect.soft(page.locator("h1")).toHaveCount(1);
		await expect.soft(page.locator("h1").first()).toHaveText(/\S/u);
	});
}
