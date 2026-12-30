import { expect, test, type Page } from "@playwright/test";

import { watchErrors } from "./helpers";
import { open, POSTS, POSTS_WITH_TOC } from "./interact-support";

const h1 = (page: Page) => page.locator("h1").first();
const scrollY = (page: Page) => page.evaluate(() => Math.round(window.scrollY));

test.describe("back and forward", () => {
	test("a three-page journey can be walked back and forward again, page by page", async ({
		page,
	}) => {
		const errors = watchErrors(page);
		await open(page, "/");
		await page
			.getByRole("navigation", { name: "Primary" })
			.getByRole("link", { name: "Writing" })
			.click();
		await expect(h1(page)).toHaveText("Writing");
		const post = POSTS[0];
		await page.locator(`main a[href="${post.path}"]`).first().click();
		await expect(page).toHaveURL((url) => url.href.endsWith(post.path));
		await expect(h1(page)).toHaveText(post.title);

		await page.goBack();
		await expect(page).toHaveURL(/\/posts$/u);
		await expect(h1(page)).toHaveText("Writing");
		await page.goBack();
		await expect(page).toHaveURL(/\/$/u);
		await page.goForward();
		await expect(page).toHaveURL(/\/posts$/u);
		await page.goForward();
		await expect(page).toHaveURL((url) => url.href.endsWith(post.path));
		await expect(h1(page)).toHaveText(post.title);
		expect(errors).toEqual([]);
	});

	test("after going back, the page is interactive again (palette, theme toggle)", async ({
		page,
	}) => {
		await open(page, "/");
		await page.getByRole("link", { name: "Archive" }).click();
		await expect(page).toHaveURL(/\/archive$/u);
		await page.goBack();
		await expect(page).toHaveURL(/\/$/u);
		await page.waitForLoadState("networkidle");
		await page.keyboard.press("Control+k");
		await expect(page.getByRole("dialog", { name: "Search and commands" })).toBeVisible();
		await page.keyboard.press("Escape");
		await page.getByRole("button", { name: /^Theme:/u }).click();
		await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
	});

	test("the theme chosen on one page is still in force after Back to a page loaded earlier", async ({
		page,
	}) => {
		await open(page, "/");
		await page
			.getByRole("navigation", { name: "Primary" })
			.getByRole("link", { name: "Notes" })
			.click();
		await expect(h1(page)).toHaveText("Notes");
		await page.getByRole("button", { name: /^Theme:/u }).click();
		await page.getByRole("button", { name: /^Theme:/u }).click();
		await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
		await page.goBack();
		await expect(page).toHaveURL(/\/$/u);
		await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
	});

	test("a palette jump is a normal navigation: Back returns, with the palette closed", async ({
		page,
	}) => {
		await open(page, "/");
		await page.keyboard.press("Control+k");
		await page.getByRole("option", { name: "Series", exact: true }).click();
		await expect(page).toHaveURL(/\/series$/u);
		await page.goBack();
		await expect(page).toHaveURL(/\/$/u);
		await expect(page.getByRole("dialog")).toHaveCount(0);
	});

	test("successive searches each get a history entry and Back restores the earlier results", async ({
		page,
	}) => {
		await open(page, "/search?q=static");
		await page.getByRole("searchbox", { name: "Search posts" }).fill("deploy");
		await page.keyboard.press("Enter");
		await expect(page).toHaveURL(/q=deploy$/u);
		await page.goBack();
		await expect(page).toHaveURL(/q=static$/u);
		// (The field itself may show what was last typed: browsers restore form state on Back.)
		await expect(page.getByText(/results? for "static"/u)).toBeVisible();
		await page.goForward();
		await expect(page.getByText(/results? for "deploy"/u)).toBeVisible();
	});

	test("using the table of contents never adds history entries: Back leaves the article", async ({
		page,
	}) => {
		const post = POSTS_WITH_TOC[0];
		await open(page, "/posts");
		await page.locator(`main a[href="${post.path}"]`).first().click();
		await expect(page).toHaveURL((url) => url.href.endsWith(post.path));
		await page.waitForLoadState("networkidle");
		const buttons = page.locator(".branched-menu button:visible");
		await buttons.last().click();
		await expect.poll(() => page.evaluate(() => location.hash)).toMatch(/^#[a-z]+(?:-[a-z]+)+$/u);
		await page.goBack();
		await expect(page).toHaveURL(/\/posts$/u);
	});
});

test.describe("scroll position", () => {
	test("Back to a long list lands where the visitor left it", async ({ page }) => {
		await page.setViewportSize({ width: 1440, height: 500 });
		await open(page, "/posts");
		const max = await page.evaluate(() => document.documentElement.scrollHeight - innerHeight);
		expect(max, "the list is taller than the window").toBeGreaterThan(300);
		const target = Math.min(400, max);
		await page.evaluate((y) => {
			window.scrollTo({ top: y, behavior: "instant" });
		}, target);
		await expect.poll(() => scrollY(page)).toBe(target);
		await page
			.locator("main a[href^='/posts/']")
			.last()
			.evaluate((el) => {
				(el as HTMLElement).click();
			});
		await expect(page).toHaveURL(/\/posts\/[a-z0-9-]+$/u);
		await page.goBack();
		await expect(page).toHaveURL(/\/posts$/u);
		await expect.poll(() => scrollY(page), { timeout: 8000 }).toBeGreaterThan(target - 40);
		expect(await scrollY(page)).toBeLessThan(target + 40);
	});

	test("a new page opened by link starts at the top, even from far down the previous one", async ({
		page,
	}) => {
		await page.setViewportSize({ width: 1440, height: 500 });
		await open(page, "/posts");
		await page.evaluate(() => {
			window.scrollTo({ top: 400, behavior: "instant" });
		});
		const post = POSTS[0];
		await page
			.locator(`main a[href="${post.path}"]`)
			.last()
			.evaluate((el) => {
				(el as HTMLElement).click();
			});
		await expect(page).toHaveURL(/\/posts\/[a-z0-9-]+$/u);
		// The address changes first, then the page with its place.
		await expect(h1(page)).toHaveText(post.title);
		expect(await scrollY(page)).toBeLessThan(5);
	});

	test("reloading an article keeps the reader's place", async ({ page }) => {
		await open(page, POSTS_WITH_TOC[0]?.path ?? "/");
		await page.evaluate(() => {
			window.scrollTo({ top: 700, behavior: "instant" });
		});
		await expect.poll(() => scrollY(page)).toBe(700);
		await page.reload();
		await expect(h1(page)).toBeVisible();
		await expect.poll(() => scrollY(page), { timeout: 8000 }).toBeGreaterThan(600);
	});

	test("a link to the same page's #fragment scrolls there without leaving the page", async ({
		page,
	}) => {
		await open(page, POSTS_WITH_TOC[0]?.path ?? "/");
		const id = await page.locator(".prose h2").first().getAttribute("id");
		await page.evaluate((hash) => {
			location.hash = hash;
		}, id ?? "");
		await expect.poll(() => scrollY(page)).toBeGreaterThan(200);
		await expect(page).toHaveURL((url) => url.href.endsWith(`#${id}`));
	});
});
