import { expect, test } from "@playwright/test";

import { CHECKED_ROUTES } from "./routes";

const VIEWPORTS = [
	{ name: "phone", width: 360, height: 740 },
	{ name: "tablet", width: 768, height: 1024 },
	{ name: "desktop", width: 1440, height: 900 },
] as const;

// Everything that can be asked of a page once it is there is asked of the same one: opening it is
// what takes the time. `soft`, so that one mistake does not hide the next.
for (const path of CHECKED_ROUTES) {
	test.describe(path, () => {
		test("does not scroll sideways on a phone, a tablet or a desktop", async ({ page }) => {
			for (const { name, width, height } of VIEWPORTS) {
				await page.setViewportSize({ width, height });
				await page.goto(path);
				await page.waitForLoadState("networkidle");
				const overflow = await page.evaluate(() => {
					const doc = document.documentElement;
					return doc.scrollWidth - doc.clientWidth;
				});
				expect.soft(overflow, `${name} (${width}px)`).toBeLessThanOrEqual(1);
			}
		});

		test("has its landmarks, headings in order, pictures that load and links with names", async ({
			page,
		}) => {
			await page.goto(path);
			await page.waitForLoadState("networkidle");

			await expect.soft(page.locator("main")).toHaveCount(1);
			await expect.soft(page.locator("header").first()).toBeVisible();
			await expect.soft(page.locator("footer").first()).toBeVisible();
			await expect
				.soft(page.getByRole("navigation", { name: /^(?:Primary|主导航)$/u }))
				.toHaveCount(1);

			const levels = await page.$$eval(
				"main h1, main h2, main h3, main h4, main h5, main h6",
				(hs) => hs.map((h) => Number(h.tagName.slice(1))),
			);
			const skips = levels.flatMap((level, i) => {
				const previous = levels[i - 1] ?? level;
				return level > previous + 1 ? [`h${previous} -> h${level}`] : [];
			});
			expect.soft(skips, "heading levels that are skipped").toEqual([]);

			const pictures = await page.$$eval("img", (imgs) =>
				imgs
					.filter(
						(img) => img.getAttribute("alt") === null || (img.complete && img.naturalWidth === 0),
					)
					.map((img) => img.getAttribute("src") ?? "(no src)"),
			);
			expect.soft(pictures, "pictures without alt text or that do not load").toEqual([]);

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
			expect.soft(unnamed, "links and buttons without a name").toEqual([]);

			const unsafe = await page.$$eval('a[target="_blank"]', (as) =>
				as
					.filter((a) => !/noopener/u.test(a.getAttribute("rel") ?? ""))
					.map((a) => a.getAttribute("href")),
			);
			expect.soft(unsafe, "links to a new tab without noopener").toEqual([]);
		});
	});
}
