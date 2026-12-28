import { expect, test } from "@playwright/test";

import { quietNeighbours } from "../support/neighbours";
import { watchErrors } from "./helpers";
import { ROUTES } from "./routes";

test.beforeEach(async ({ page }) => {
	await quietNeighbours(page);
});

for (const path of ROUTES) {
	test.describe(path, () => {
		test("loads without console errors or failed requests", async ({ page }) => {
			const errors = watchErrors(page);
			const failed: string[] = [];
			page.on("requestfailed", (r) => failed.push(`${r.url()} ${r.failure()?.errorText ?? ""}`));
			page.on("response", (r) => {
				if (r.status() >= 400) {
					failed.push(`${r.status()} ${r.url()}`);
				}
			});
			await page.goto(path);
			await page.waitForLoadState("networkidle");
			expect(errors).toEqual([]);
			expect(failed).toEqual([]);
		});

		test("only talks to its own origin", async ({ page, baseURL }) => {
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
			await page.goto(path);
			await page.waitForLoadState("networkidle");
			expect(foreign).toEqual([]);
		});

		test("renders its content with JavaScript disabled", async ({ browser, baseURL }) => {
			const context = await browser.newContext({ javaScriptEnabled: false, baseURL });
			const page = await context.newPage();
			await page.goto(path);
			await expect(page.locator("h1")).toHaveCount(1);
			await expect(page.locator("main")).toContainText(/\S{3,}/u);
			await context.close();
		});

		for (const mode of ["light", "dark"] as const) {
			test(`honours the ${mode} theme cookie on first paint`, async ({
				context,
				page,
				baseURL,
			}) => {
				await context.addCookies([
					{ name: "theme", value: mode, url: baseURL ?? "http://localhost:4321" },
				]);
				await page.goto(path);
				await expect(page.locator("html")).toHaveAttribute("data-theme", mode);
				const scheme = await page.evaluate(
					() => getComputedStyle(document.documentElement).colorScheme,
				);
				expect(scheme).toContain(mode);
			});
		}

		test("internal links on the page resolve", async ({ page, request }) => {
			await page.goto(path);
			const hrefs = await page.$$eval("a[href^='/']", (as) => [
				...new Set(as.map((a) => a.getAttribute("href") ?? "")),
			]);
			const broken: string[] = [];
			for (const href of hrefs) {
				const target = href.split("#")[0] ?? "";
				if (!target || target.startsWith("//")) {
					continue;
				}
				const res = await request.get(target);
				if (res.status() >= 400) {
					broken.push(`${target} -> ${res.status()}`);
				}
			}
			expect(broken).toEqual([]);
		});
	});
}
