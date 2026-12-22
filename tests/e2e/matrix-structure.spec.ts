import { expect, test } from "@playwright/test";

import { ROUTES } from "./routes";

const VIEWPORTS = [
	{ name: "phone", width: 360, height: 740 },
	{ name: "tablet", width: 768, height: 1024 },
	{ name: "desktop", width: 1440, height: 900 },
] as const;

for (const path of ROUTES) {
	test.describe(path, () => {
		for (const vp of VIEWPORTS) {
			test(`does not scroll sideways at ${vp.name} (${vp.width}px)`, async ({ page }) => {
				await page.setViewportSize({ width: vp.width, height: vp.height });
				await page.goto(path);
				await page.waitForLoadState("networkidle");
				const overflow = await page.evaluate(() => {
					const doc = document.documentElement;
					return doc.scrollWidth - doc.clientWidth;
				});
				expect(overflow).toBeLessThanOrEqual(1);
			});
		}

		test("has one main landmark, a banner and a footer", async ({ page }) => {
			await page.goto(path);
			await expect(page.locator("main")).toHaveCount(1);
			await expect(page.locator("header").first()).toBeVisible();
			await expect(page.locator("footer").first()).toBeVisible();
			await expect(page.getByRole("navigation", { name: /^(?:Primary|主导航)$/u })).toHaveCount(1);
		});

		test("heading levels never skip downwards", async ({ page }) => {
			await page.goto(path);
			const levels = await page.$$eval(
				"main h1, main h2, main h3, main h4, main h5, main h6",
				(hs) => hs.map((h) => Number(h.tagName.slice(1))),
			);
			let previous = 0;
			const skips: string[] = [];
			for (const level of levels) {
				if (previous > 0 && level > previous + 1) {
					skips.push(`h${previous} -> h${level}`);
				}
				previous = level;
			}
			expect(skips).toEqual([]);
		});

		test("images have alt text and actually load", async ({ page }) => {
			await page.goto(path);
			await page.waitForLoadState("networkidle");
			const bad = await page.$$eval("img", (imgs) =>
				imgs
					.filter(
						(img) => img.getAttribute("alt") === null || (img.complete && img.naturalWidth === 0),
					)
					.map((img) => img.getAttribute("src") ?? "(no src)"),
			);
			expect(bad).toEqual([]);
		});

		test("links and buttons have accessible names", async ({ page }) => {
			await page.goto(path);
			const unnamed = await page.$$eval("a[href], button", (els) =>
				els
					.filter((el) => {
						const name =
							el.getAttribute("aria-label") ??
							el.getAttribute("aria-labelledby") ??
							el.getAttribute("title") ??
							el.textContent;
						return !name || name.trim().length === 0;
					})
					.map((el) => el.outerHTML.slice(0, 120)),
			);
			expect(unnamed).toEqual([]);
		});

		test("external links open safely", async ({ page }) => {
			await page.goto(path);
			const unsafe = await page.$$eval('a[target="_blank"]', (as) =>
				as
					.filter((a) => !/noopener/u.test(a.getAttribute("rel") ?? ""))
					.map((a) => a.getAttribute("href")),
			);
			expect(unsafe).toEqual([]);
		});
	});
}
