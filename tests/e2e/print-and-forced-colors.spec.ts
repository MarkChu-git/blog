/* oxlint-disable unicorn/consistent-function-scoping --
   The callbacks passed to page.evaluate run inside the page, so each one carries its own helpers. */
import { expect, test, type Page } from "@playwright/test";

import { PATH } from "../support/picks";
import { ARTICLE } from "./helpers";

// A4 at 96 dpi.
const A4 = { width: 794, height: 1123 };

/** Elements the print stylesheet removes, with a count of how many are still rendered. */
function renderedControls(page: Page): Promise<Record<string, number>> {
	return page.evaluate(() => {
		const selectors: Record<string, string> = {
			themeToggle: 'button[aria-label^="Theme:"]',
			searchIcon: 'a[aria-label^="Search"]',
			progress: ".reading-progress",
			copy: ".code-copy",
			footerCat: ".cat--peek",
		};
		const shown = (el: Element) => {
			const s = getComputedStyle(el);
			const r = el.getBoundingClientRect();
			return s.display !== "none" && s.visibility !== "hidden" && r.width > 0 && r.height > 0;
		};
		return Object.fromEntries(
			Object.entries(selectors).map(([name, selector]) => [
				name,
				[...document.querySelectorAll(selector)].filter((el) => shown(el)).length,
			]),
		);
	});
}

async function load(page: Page, path: string) {
	const res = await page.goto(path);
	expect(res?.status(), `status of ${path}`).toBe(200);
	await page.waitForLoadState("networkidle");
}

test.describe("print", () => {
	test.beforeEach(async ({ page }) => {
		await page.setViewportSize(A4);
	});

	for (const path of ["/", "/posts", ARTICLE, PATH.doc]) {
		test(`${path} hides on-screen-only controls`, async ({ page }) => {
			await load(page, path);
			// Controls exist on screen, so the assertion below is about print and not about absence.
			const onScreen = await renderedControls(page);
			expect(onScreen.themeToggle, "theme toggle on screen").toBeGreaterThan(0);

			await page.emulateMedia({ media: "print" });
			expect(await renderedControls(page)).toStrictEqual({
				themeToggle: 0,
				searchIcon: 0,
				progress: 0,
				copy: 0,
				footerCat: 0,
			});
		});
	}

	for (const path of ["/", ARTICLE]) {
		test(`${path} prints dark text on light paper when the dark theme is chosen`, async ({
			page,
			context,
		}) => {
			await context.addCookies([{ name: "theme", value: "dark", domain: "localhost", path: "/" }]);
			await load(page, path);
			await page.emulateMedia({ media: "print", colorScheme: "dark" });
			const text = await page
				.locator("main p, main h1")
				.first()
				.evaluate((el) => {
					const [r = 255, g = 255, b = 255] = getComputedStyle(el)
						.color.match(/[\d.]+/gu)
						?.map(Number) ?? [255, 255, 255];
					return {
						scheme: getComputedStyle(document.documentElement).colorScheme,
						luma: (r + g + b) / 3,
					};
				});
			expect(text.scheme).toBe("light");
			// Paper is white: text must be dark whatever the screen theme was.
			expect(text.luma).toBeLessThan(110);
		});
	}
});

test.describe("forced colors (Windows High Contrast)", () => {
	test.use({ forcedColors: "active" });

	test("the command palette dialog is outlined, since shadows are dropped", async ({ page }) => {
		await load(page, "/");
		expect(await page.evaluate(() => matchMedia("(forced-colors: active)").matches)).toBe(true);
		await page.keyboard.press("Control+k");
		const dialog = page.getByRole("dialog", { name: "Search and commands" });
		await expect(dialog).toBeVisible();
		const edge = await dialog.evaluate((el) => {
			const s = getComputedStyle(el);
			return { style: s.outlineStyle, width: Number(s.outlineWidth.replace("px", "")) };
		});
		expect(edge.style).toBe("solid");
		expect(edge.width).toBeGreaterThanOrEqual(1);
	});

	test("the box of a task has an edge in a text without any other block", async ({ page }) => {
		await load(page, PATH.post);
		await expect(page.locator('link[href*="blocks"]')).toHaveCount(0);
		const width = await page.locator(".prose").evaluate((prose) => {
			const task = document.createElement("li");
			task.className = "task-list-item";
			const box = document.createElement("input");
			box.type = "checkbox";
			box.disabled = true;
			task.appendChild(box);
			prose.appendChild(task);
			return getComputedStyle(box).borderTopWidth;
		});
		expect(width).toBe("1px");
	});
});
