import type { Page } from "@playwright/test";

/**
 * An empty page in the place of what other sites show in their frames. What those are like inside
 * is theirs, changes from day to day, and says nothing about this site; the frame itself is still
 * there.
 */
export async function quietNeighbours(page: Page): Promise<void> {
	await page.route(
		(url) => url.protocol === "https:" && url.hostname !== "localhost",
		async (route) => {
			if (route.request().resourceType() !== "document") {
				await route.fallback();
				return;
			}
			await route.fulfill({
				contentType: "text/html",
				body: '<!doctype html><html lang="en"><title>Another site</title><p>Another site</p></html>',
			});
		},
	);
}
