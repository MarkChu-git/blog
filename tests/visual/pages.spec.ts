import { expect, test } from "@playwright/test";

import { ROUTES } from "../e2e/routes";
import { openStable, routeSlug, THEMES } from "../support/stabilize";

// One full-page baseline per route, per theme. The project (visual-desktop / visual-phone) decides
// the viewport, so the same file yields both sets. Dates and the footer year are frozen and the
// WebGL backdrop is hidden by openStable(); everything else is real rendering.
for (const theme of THEMES) {
	for (const path of ROUTES) {
		test(`${path} looks right in ${theme} mode`, async ({ page }) => {
			await openStable(page, path, theme);
			await expect(page).toHaveScreenshot(`${routeSlug(path)}-${theme}.webp`, { fullPage: true });
		});
	}

	test(`the 404 page looks right in ${theme} mode`, async ({ page }) => {
		await openStable(page, "/definitely-not-a-page", theme, 404);
		await expect(page).toHaveScreenshot(`not-found-${theme}.webp`, { fullPage: true });
	});
}
