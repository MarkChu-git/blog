import { expect, test, type Page } from "@playwright/test";

import { PATH } from "../support/seed-content";
import { open } from "./interact-support";

/** What a finger or a mouse could select: the first element of each kind on the page. */
const selectable = async (page: Page, selectors: string[]) => {
	const found: Record<string, boolean> = {};
	for (const selector of selectors) {
		found[selector] = await page
			.locator(selector)
			.first()
			.evaluate((el) => getComputedStyle(el).userSelect !== "none");
	}
	return found;
};
const all = (selectors: string[], value: boolean) =>
	Object.fromEntries(selectors.map((selector) => [selector, value]));

const CONTROLS = ["[data-tray]", ".wall", "[data-cat-toy]"];
const ROWS = ["[data-glide-item] a", "[data-series-card] li", "[data-section-head]", "footer a"];
const READ = ["main h1", ".prose p", ".prose pre"];

test("with a mouse only the controls cannot be selected", async ({ page }) => {
	await open(page, "/");
	expect(await selectable(page, CONTROLS)).toEqual(all(CONTROLS, false));
	expect(await selectable(page, ROWS)).toEqual(all(ROWS, true));
});

test("a finger that rests on a row or a card selects nothing, and an article stays selectable", async ({
	browser,
	baseURL,
}) => {
	const context = await browser.newContext({
		baseURL,
		viewport: { width: 390, height: 844 },
		hasTouch: true,
		isMobile: true,
	});
	const page = await context.newPage();
	await open(page, "/");
	const pressed = [...CONTROLS, ...ROWS];
	expect(await selectable(page, pressed)).toEqual(all(pressed, false));
	await open(page, PATH.article);
	expect(await selectable(page, READ)).toEqual(all(READ, true));
	await context.close();
});
