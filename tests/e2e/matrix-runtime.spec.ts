import { expect, test } from "@playwright/test";

import { quietNeighbours } from "../support/neighbours";
import { watchErrors } from "./helpers";
import { CHECKED_ROUTES } from "./routes";

test.beforeEach(async ({ page }) => {
	await quietNeighbours(page);
});

// That a page is there without its scripts is in tests/resilience/network.spec.ts, and that every
// link leads somewhere in http-links.spec.ts.
for (const path of CHECKED_ROUTES) {
	test.describe(path, () => {
		test("loads without errors, and asks nobody but its own origin", async ({ page, baseURL }) => {
			const errors = watchErrors(page);
			const failed: string[] = [];
			const foreign: string[] = [];
			const origin = new URL(baseURL ?? "http://localhost:4321").origin;
			page.on("request", (r) => {
				const url = r.url();
				// A player of another site is a page of its own in a frame, and that asks its own site.
				if (
					r.frame() === page.mainFrame() &&
					!url.startsWith("data:") &&
					!url.startsWith("blob:") &&
					new URL(url).origin !== origin
				) {
					foreign.push(url);
				}
			});
			page.on("requestfailed", (r) => failed.push(`${r.url()} ${r.failure()?.errorText ?? ""}`));
			page.on("response", (r) => {
				if (r.status() >= 400) {
					failed.push(`${r.status()} ${r.url()}`);
				}
			});
			await page.goto(path);
			await page.waitForLoadState("networkidle");
			expect.soft(errors).toEqual([]);
			expect.soft(failed).toEqual([]);
			expect.soft(foreign).toEqual([]);
		});

		test("honours the theme cookie on first paint", async ({ context, page, baseURL }) => {
			for (const mode of ["light", "dark"] as const) {
				await context.addCookies([
					{ name: "theme", value: mode, url: baseURL ?? "http://localhost:4321" },
				]);
				await page.goto(path);
				await expect(page.locator("html")).toHaveAttribute("data-theme", mode);
				const scheme = await page.evaluate(
					() => getComputedStyle(document.documentElement).colorScheme,
				);
				expect(scheme).toContain(mode);
			}
		});
	});
}
