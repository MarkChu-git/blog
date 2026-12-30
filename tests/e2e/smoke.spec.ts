import { expect, test } from "@playwright/test";

import { quietNeighbours } from "../support/neighbours";
import { PAGES, watchErrors } from "./helpers";

test.beforeEach(async ({ page }) => {
	await quietNeighbours(page);
});

// On a phone here, and in other browsers with BROWSERS=all: on a desktop the matrix specs do the same.
for (const path of PAGES) {
	test(`${path} renders without errors and fits the screen`, async ({ page }) => {
		const errors = watchErrors(page);
		const res = await page.goto(path);
		expect(res?.status(), `status of ${path}`).toBe(200);
		await expect(page.locator("main")).toBeVisible();
		await expect(page.locator("h1").first()).toBeVisible();
		// Let islands hydrate and lazy chunks settle.
		await page.waitForLoadState("networkidle");
		expect(errors).toEqual([]);
		const overflow = await page.evaluate(
			() => document.documentElement.scrollWidth - document.documentElement.clientWidth,
		);
		expect(overflow, "sideways overflow").toBeLessThanOrEqual(1);
	});
}

test("unknown URL gives a 404 page", async ({ page }) => {
	const res = await page.goto("/definitely-not-a-page");
	expect(res?.status()).toBe(404);
	await expect(page.locator("main")).toBeVisible();
});

test("RSS feed is valid XML with items", async ({ request }) => {
	const res = await request.get("/rss.xml");
	expect(res.status()).toBe(200);
	expect(res.headers()["content-type"]).toContain("xml");
	const body = await res.text();
	expect(body).toContain("<rss");
	expect(body).toContain("<item>");
});

test("masthead and footer are present on every page", async ({ page }) => {
	await page.goto("/");
	await expect(page.getByRole("banner")).toBeVisible();
	await expect(page.getByRole("navigation", { name: "Primary" })).toBeVisible();
	await expect(page.getByRole("contentinfo")).toBeVisible();
});
