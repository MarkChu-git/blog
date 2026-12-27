import { expect, test, type Page } from "@playwright/test";

import { open, pretendGraphicsCard } from "./interact-support";

// The covers of series, printed on keycaps, and the wall of the missing page: what is there without
// a graphics card, and what is laid over it with one.

const cover = (page: Page) => page.locator("[data-keycap]").first();
const light = (page: Page) => cover(page).locator("canvas");
/** What is drawn, read from the canvas itself. */
const drawn = (page: Page) => light(page).evaluate((el: HTMLCanvasElement) => el.toDataURL());

test.describe("a cover as a keycap", () => {
	test("is the picture alone where there is no graphics card", async ({ page }) => {
		await open(page, "/series");
		await page.waitForTimeout(1500);
		await expect(page.locator("canvas")).toHaveCount(0);
		await expect(cover(page).locator("img")).toBeVisible();
	});

	for (const path of ["/series", "/series/inkstone-from-scratch"]) {
		test(`has its light exactly over the picture on ${path}`, async ({ page }) => {
			const said: string[] = [];
			page.on("console", (m) => {
				// Without a graphics card a canvas is copied by way of the processor, and Chrome says so.
				if (!m.text().includes("ReadPixels")) {
					said.push(m.text());
				}
			});
			page.on("pageerror", (e) => said.push(e.message));
			await page.addInitScript(pretendGraphicsCard);
			await open(page, path);
			await expect(cover(page)).toHaveAttribute("data-live");
			expect(await light(page).boundingBox()).toEqual(await cover(page).boundingBox());
			await expect(light(page)).toHaveCSS("pointer-events", "none");
			expect(said).toEqual([]);
		});
	}

	test("is lit where the pointer is, and still again without it", async ({ page }) => {
		await page.addInitScript(pretendGraphicsCard);
		await open(page, "/series");
		await expect(cover(page)).toHaveAttribute("data-live");
		const alone = await drawn(page);
		await cover(page).hover();
		await expect.poll(() => drawn(page)).not.toBe(alone);
	});

	test("does not move for those who asked for that", async ({ page }) => {
		await page.addInitScript(pretendGraphicsCard);
		await page.emulateMedia({ reducedMotion: "reduce" });
		await open(page, "/series");
		await expect(cover(page)).toHaveAttribute("data-live");
		const before = await drawn(page);
		await cover(page).hover();
		await page.waitForTimeout(600);
		expect(await drawn(page)).toBe(before);
	});
});

test.describe("a cover on a phone", () => {
	test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

	test("lets the light slide as the page goes by on a phone", async ({ page }) => {
		await page.addInitScript(pretendGraphicsCard);
		await open(page, "/series");
		await expect(cover(page)).toHaveAttribute("data-live");
		await page.waitForTimeout(1200);
		const before = await drawn(page);
		await page.evaluate(() => {
			scrollBy({ top: 160, behavior: "instant" });
		});
		await expect.poll(() => drawn(page)).not.toBe(before);
	});
});

for (const width of [390, 1280]) {
	test(`the missing page is a wall that says 404 (${width}px)`, async ({ page }) => {
		await page.setViewportSize({ width, height: 800 });
		await page.addInitScript(pretendGraphicsCard);
		await page.emulateMedia({ reducedMotion: "reduce" });
		await page.goto("/definitely-not-a-page");
		await expect(page.getByRole("heading", { level: 1, name: "404" })).toBeAttached();
		await expect(page.locator(".wall-face")).toHaveAttribute("data-live");
		const wall = await page.locator(".wall-face").boundingBox();
		const milk = page.locator(".key--milk");
		await expect(milk).toHaveCount(6);
		const boxes = await milk.evaluateAll((keys) =>
			keys.map((key) => {
				const { left, right } = key.getBoundingClientRect();
				return { left, right };
			}),
		);
		for (const { left, right } of boxes) {
			expect(left).toBeGreaterThanOrEqual(wall?.x ?? 0);
			expect(right).toBeLessThanOrEqual((wall?.x ?? 0) + (wall?.width ?? 0));
		}
	});
}
