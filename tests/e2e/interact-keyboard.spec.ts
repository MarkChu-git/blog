import { expect, test, type Page } from "@playwright/test";

import { MENU, open, POSTS_WITH_TOC } from "./interact-support";

/** A readable name for whatever has focus right now. */
const focusedName = (page: Page) =>
	page.evaluate(() => {
		const el = document.activeElement;
		return (el?.getAttribute("aria-label") ?? el?.textContent ?? el?.tagName ?? "").trim();
	});

/** Press Tab until `done` is true, returning the names of everything focused along the way. */
async function tabUntil(page: Page, limit: number, done: (name: string) => boolean) {
	const seen: string[] = [];
	for (let i = 0; i < limit; i++) {
		await page.keyboard.press("Tab");
		const name = await focusedName(page);
		seen.push(name);
		if (done(name)) {
			break;
		}
	}
	return seen;
}

test.describe("keyboard-only navigation", () => {
	test("Tab walks the masthead in reading order: name, menu, search, language, theme", async ({
		page,
	}) => {
		await open(page, "/");
		const seen = await tabUntil(page, 8, (n) => n.startsWith("Theme:"));
		expect(seen).toEqual([
			expect.stringMatching(/\S/u),
			...MENU.map((m) => m.label),
			"Search (⌘K)",
			"中文",
			expect.stringMatching(/^Theme: Auto/u),
		]);
	});

	test("Shift+Tab walks back through the same controls", async ({ page }) => {
		await open(page, "/");
		await page.getByRole("button", { name: /^Theme:/u }).focus();
		await page.keyboard.press("Shift+Tab");
		await expect(page.getByRole("link", { name: "中文" })).toBeFocused();
		await page.keyboard.press("Shift+Tab");
		await expect(page.getByRole("link", { name: "Search (⌘K)" })).toBeFocused();
		await page.keyboard.press("Shift+Tab");
		await expect(
			page.getByRole("navigation", { name: "Primary" }).getByRole("link").last(),
		).toBeFocused();
	});

	test("every masthead and footer control shows a visible focus ring when reached with Tab", async ({
		page,
	}) => {
		await open(page, "/posts");
		const rings: { name: string; ring: boolean }[] = [];
		for (let i = 0; i < 60; i++) {
			await page.keyboard.press("Tab");
			const info = await page.evaluate(() => {
				const el = document.activeElement;
				if (!el || el === document.body) {
					return null;
				}
				const inChrome = !!el.closest("header, footer");
				const s = getComputedStyle(el);
				const outline = s.outlineStyle !== "none" && Number(s.outlineWidth.slice(0, -2)) > 0;
				const shadow = s.boxShadow !== "none";
				return {
					name: (el.getAttribute("aria-label") ?? el.textContent).trim(),
					inChrome,
					ring: outline || shadow,
				};
			});
			if (info?.inChrome) {
				rings.push({ name: info.name, ring: info.ring });
			}
		}
		// name + 4 menu + search + theme + RSS + Archive + credit
		expect(rings.length).toBeGreaterThanOrEqual(MENU.length + 6);
		expect(rings.filter((r) => !r.ring).map((r) => r.name)).toEqual([]);
	});

	test("a whole visit by keyboard: Tab to a menu link, Enter, Tab into the list, Enter on a post", async ({
		page,
	}) => {
		await open(page, "/");
		await tabUntil(page, 6, (n) => n === "Writing");
		await page.keyboard.press("Enter");
		await expect(page).toHaveURL(/\/posts$/u);
		await page.waitForLoadState("networkidle");
		let onPost = false;
		for (let i = 0; i < 14 && !onPost; i++) {
			await page.keyboard.press("Tab");
			onPost = await page.evaluate(
				() => document.activeElement?.getAttribute("href")?.startsWith("/posts/") ?? false,
			);
		}
		expect(onPost, "Tab reaches a post link within a few presses").toBe(true);
		await page.keyboard.press("Enter");
		await expect(page).toHaveURL(/\/posts\/[a-z0-9-]+$/u);
		await expect(page.locator("h1")).toBeVisible();
	});

	test("Escape with nothing open leaves the page exactly as it was", async ({ page }) => {
		await open(page, POSTS_WITH_TOC[0]?.path ?? "/");
		const before = await page.evaluate(() => ({ y: scrollY, url: location.href }));
		await page.keyboard.press("Escape");
		await expect(page.getByRole("dialog")).toHaveCount(0);
		expect(await page.evaluate(() => ({ y: scrollY, url: location.href }))).toEqual(before);
	});

	test("the table of contents is operable by keyboard alone", async ({ page }) => {
		const post = POSTS_WITH_TOC.find((p) => p.headings.some((h) => h.level === 2));
		await open(page, post?.path ?? "/");
		const first = post?.headings.find((h) => h.level === 2);
		const target = page
			.locator(".branched-menu")
			.getByRole("button", { name: first?.label ?? "", exact: true });
		// A section that is already open folds on the first press and scrolls on the second.
		await target.focus();
		await expect(target).toBeFocused();
		if ((await target.getAttribute("aria-expanded")) === "true") {
			await page.keyboard.press("Enter");
		}
		await page.keyboard.press("Enter");
		await expect.poll(() => page.evaluate(() => location.hash)).toMatch(/^#[a-z]+(?:-[a-z]+)+$/u);
		await expect(target).toBeFocused();
		await page.keyboard.press("Tab");
		const next = await focusedName(page);
		expect(next.length).toBeGreaterThan(0);
	});

	test("folded TOC branches are skipped by Tab until their section is opened", async ({ page }) => {
		const post = POSTS_WITH_TOC.find((p) => p.headings.some((h) => h.level === 3));
		await open(page, post?.path ?? "/");
		const items = page.locator(".branched-menu__item");
		const sections = page.locator(".branched-menu__head[aria-expanded]");
		await sections.first().click();
		await expect(sections.first()).toHaveAttribute("aria-expanded", "false");
		for (const tabindex of await items.evaluateAll((els) =>
			els.map((e) => e.getAttribute("tabindex")),
		)) {
			expect(["0", "-1"]).toContain(tabindex);
		}
		await expect(items.first()).toHaveAttribute("tabindex", "-1");
		await expect(items.first().locator("xpath=ancestor::div[@aria-hidden='true']")).toHaveCount(1);
	});
});
