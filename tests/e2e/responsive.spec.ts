import { expect, test } from "@playwright/test";

import { ARTICLE } from "./helpers";

test("no page scrolls sideways", async ({ page }) => {
	for (const path of ["/", "/posts", ARTICLE, "/projects", "/search"]) {
		await page.goto(path);
		await page.waitForLoadState("networkidle");
		const overflow = await page.evaluate(
			() => document.documentElement.scrollWidth - document.documentElement.clientWidth,
		);
		expect(overflow, `horizontal overflow on ${path}`).toBeLessThanOrEqual(1);
	}
});

test("article collapses to a single column on a phone", async ({ page, viewport }) => {
	test.skip((viewport?.width ?? 1440) > 700, "phone only");
	await page.goto(ARTICLE);
	const prose = await page.locator(".prose").first().boundingBox();
	expect(prose?.width ?? 0).toBeGreaterThan((viewport?.width ?? 400) * 0.8);
});
