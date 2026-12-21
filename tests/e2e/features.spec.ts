import { expect, test } from "@playwright/test";

import { PATH, TITLE } from "../support/seed-content";
import { ARTICLE, watchErrors } from "./helpers";

test.describe("article", () => {
	test("table of contents is a branched tree that follows the page", async ({ page }) => {
		const errors = watchErrors(page);
		await page.goto(ARTICLE);
		const toc = page.locator(".branched-menu");
		await expect(toc).toBeVisible();
		const heads = toc.locator(".branched-menu__head");
		expect(await heads.count()).toBeGreaterThan(2);

		// Clicking a row scrolls to its heading and pins it as the current one.
		await heads.nth(2).click();
		await expect.poll(() => page.evaluate(() => location.hash)).toMatch(/^#heading-\d+$/u);
		await expect(toc.locator("[data-active], [aria-current='true']").first()).toBeVisible();
		expect(errors).toEqual([]);
	});

	test("code blocks get a copy button that copies the code", async ({ page, context }) => {
		await context.grantPermissions(["clipboard-read", "clipboard-write"]);
		await page.goto(ARTICLE);
		const block = page.locator(".code-block").first();
		await block.scrollIntoViewIfNeeded();
		await block.hover();
		const copy = block.locator(".code-copy");
		await copy.click();
		await expect(copy).toHaveText("Copied");
		const text = await page.evaluate(() => navigator.clipboard.readText());
		expect(text.length).toBeGreaterThan(5);
		expect(text).toContain("bun run deploy");
	});

	test("callouts render as an icon, a label and a body", async ({ page }) => {
		await page.goto(ARTICLE);
		const callout = page.locator("aside.callout").first();
		await expect(callout.locator(".callout-icon")).toBeVisible();
		await expect(callout.locator(".callout-label")).not.toBeEmpty();
		await expect(callout.locator(".callout-body")).not.toBeEmpty();
	});

	test("shows a reading-progress bar and the three-column layout on desktop", async ({ page }) => {
		await page.goto(ARTICLE);
		await expect(page.locator(".reading-progress")).toHaveCount(1);
		const box = await page.locator(".prose").first().boundingBox();
		expect(box?.width).toBeLessThanOrEqual(700);
		await expect(page.getByText("On this page")).toBeVisible();
	});
});

test.describe("command palette (⌘K)", () => {
	test("opens with the keyboard, searches content, navigates, and closes", async ({ page }) => {
		const errors = watchErrors(page);
		await page.goto("/");
		await page.waitForLoadState("networkidle");
		await page.keyboard.press("Control+k");
		const dialog = page.getByRole("dialog");
		await expect(dialog).toBeVisible();

		await page.keyboard.type("static", { delay: 30 });
		const option = page.getByRole("option", { name: TITLE.post });
		await expect(option).toBeVisible();
		await option.click();
		await expect(page).toHaveURL(PATH.post);
		await page.waitForLoadState("networkidle");

		await page.keyboard.press("Control+k");
		await expect(page.getByRole("dialog")).toBeVisible();
		await page.keyboard.press("Escape");
		await expect(page.getByRole("dialog")).toBeHidden();
		expect(errors).toEqual([]);
	});

	test("switches theme from the palette", async ({ page }) => {
		await page.goto("/");
		await page.waitForLoadState("networkidle");
		await page.keyboard.press("Control+k");
		await page.keyboard.type("Theme: Dark", { delay: 30 });
		await page.getByRole("option", { name: "Theme: Dark" }).first().click();
		await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
		await expect(page.locator("html")).toHaveCSS("color-scheme", /dark/u);
	});

	test("the search icon opens the palette", async ({ page }) => {
		await page.goto("/");
		await page.waitForLoadState("networkidle");
		await page.getByRole("link", { name: /Search/u }).click();
		await expect(page.getByRole("dialog")).toBeVisible();
	});
});

test.describe("theme", () => {
	test("the toggle cycles and the choice survives a reload", async ({ page }) => {
		await page.goto("/");
		await page.waitForLoadState("networkidle");
		const toggle = page.getByRole("button", { name: /theme/iu });
		await toggle.click(); // system -> light
		await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
		await toggle.click(); // light -> dark
		await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
		await page.reload();
		await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
	});
});

test.describe("home", () => {
	test("opens in the first person with a name, tagline and recent writing", async ({ page }) => {
		await page.goto("/");
		await expect(page.locator("h1")).toBeVisible();
		await expect(page.getByText("/writing")).toBeVisible();
		expect(await page.locator(".home-lede").count()).toBeGreaterThan(0);
		await expect(page.locator("a[href^='/posts/']").first()).toBeVisible();
	});

	test("the shader backdrop waits for the first interaction, and the page works without it", async ({
		page,
	}) => {
		await page.goto("/");
		await page.waitForLoadState("networkidle");
		// Nobody has touched the page: only the static gradient is there, no WebGL cost.
		await expect(page.locator(".aurora-canvas")).toHaveCount(0);
		await expect(page.locator("h1")).toBeVisible();
		const webgl = await page.evaluate(
			() => !!document.createElement("canvas").getContext("webgl2"),
		);
		if (webgl) {
			await page.mouse.move(300, 200);
			await page.mouse.move(340, 240);
			await expect(page.locator(".aurora-canvas")).toBeVisible();
		}
		await expect(page.locator("h1")).toBeVisible();
	});

	test("the shader backdrop never starts for reduced motion", async ({ page }) => {
		await page.emulateMedia({ reducedMotion: "reduce" });
		await page.goto("/");
		await page.waitForLoadState("networkidle");
		await page.mouse.move(300, 200);
		await page.mouse.move(340, 240);
		await page.waitForTimeout(500);
		await expect(page.locator(".aurora-canvas")).toHaveCount(0);
		await expect(page.locator("h1")).toBeVisible();
	});
});

test.describe("projects", () => {
	test("cards are fully clickable and lead to the detail page", async ({ page }) => {
		await page.goto("/projects");
		await page.waitForLoadState("networkidle");
		const card = page.locator(".spotlight-card").first();
		await expect(card).toBeVisible();
		await card.locator("a").first().click();
		await expect(page).toHaveURL(/\/projects\/.+/u);
		await expect(page.locator("h1")).toBeVisible();
	});
});

test.describe("search page", () => {
	test("returns results for a query", async ({ page }) => {
		await page.goto("/search?q=deploy");
		await expect(page.getByRole("link", { name: /Deploying/u }).first()).toBeVisible();
	});
});
