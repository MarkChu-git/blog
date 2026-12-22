import { readFileSync } from "node:fs";

import { expect, test, type Page } from "@playwright/test";

import { seedIn } from "../support/seed-locale";
import { attrValues, fetchPath } from "./http-util";
import { open } from "./interact-support";
import { CHINESE_ROUTES } from "./routes";

const ORIGINAL = "/posts/designing-with-constraints";
/** Published in English only. */
const UNTRANSLATED = "/posts/learning-in-public";

const tray = (page: Page) => page.locator("[data-tray]");

test("the seed still has a post without a translation", () => {
	const seed = JSON.parse(readFileSync("seed/seed.json", "utf8")) as {
		content: { posts: { slug: string }[] };
	};
	const slug = UNTRANSLATED.split("/").pop();
	expect(seedIn(seed, "en").content.posts.map((p) => p.slug)).toContain(slug);
	expect(seedIn(seed, "zh").content.posts.map((p) => p.slug)).not.toContain(slug);
});

for (const route of CHINESE_ROUTES) {
	test(`${route} is in Chinese, and says where the English page is`, async ({ page }) => {
		await page.goto(route);
		await expect(page.locator("html")).toHaveAttribute("lang", "zh-Hans");
		// The site and one project have the same name in both languages.
		await expect(page.locator("h1").first()).toHaveText(/\p{Script=Han}|Dotfiles|Mark’s Blog/u);
		await expect(page.locator("main")).toContainText(/\p{Script=Han}/u);
		const english = page.locator('link[rel="alternate"][hreflang="en"]');
		if ((await page.locator('meta[name="robots"][content*="noindex"]').count()) === 0) {
			await expect(english).toHaveCount(1);
			await expect(english).toHaveAttribute(
				"href",
				// nosemgrep: detect-non-literal-regexp -- the routes come from the seed
				new RegExp(`${route.replace(/^\/zh/u, "") || "/"}$`, "u"),
			);
		}
		// Nothing but the names of things leads out of the language.
		const leaks = await page
			.locator('a[href^="/"]:not([href^="/zh"]):not([href^="/_emdash"]):not([hreflang])')
			.evaluateAll((links) => links.map((a) => a.getAttribute("href")));
		expect(leaks).toEqual([]);
	});
}

test("the switch leads to the same page in the other language and back", async ({ page }) => {
	await page.goto(ORIGINAL);
	await tray(page).getByRole("link", { name: "中文" }).click();
	await expect(page).toHaveURL(`/zh${ORIGINAL}`);
	await expect(page.locator("h1")).toHaveText("在限制中做设计");
	await tray(page).getByRole("link", { name: "English" }).click();
	await expect(page).toHaveURL(ORIGINAL);
});

test("without a translation the switch leads to the list", async ({ page }) => {
	await page.goto(UNTRANSLATED);
	await expect(page.locator('link[rel="alternate"][hreflang^="zh"]')).toHaveCount(0);
	await tray(page).getByRole("link", { name: "中文" }).click();
	await expect(page).toHaveURL("/zh/posts");
	await expect(page.locator(`main a[href$="${UNTRANSLATED}"]`)).toHaveCount(0);
});

test("the Chinese address of an untranslated post leads to the original", async ({ page }) => {
	await page.goto(`/zh${UNTRANSLATED}`);
	await expect(page).toHaveURL(UNTRANSLATED);
	await expect(page.locator("html")).toHaveAttribute("lang", "en");
});

test("an unknown Chinese page is a 404 in Chinese", async ({ page }) => {
	const response = await page.goto("/zh/nothing-here");
	expect(response?.status()).toBe(404);
	await expect(page.locator("html")).toHaveAttribute("lang", "zh-Hans");
});

test("search finds a word inside a clause", async ({ page, request }) => {
	await page.goto(`/zh/search?q=${encodeURIComponent("限制")}`);
	await expect(page.locator('main a[href="/zh/posts/designing-with-constraints"]')).toBeVisible();
	const response = await request.get(`/zh/search.json?q=${encodeURIComponent("限制")}`);
	const body = (await response.json()) as { data: { items: { url: string }[] } };
	expect(body.data.items.map((i) => i.url)).toContain("/zh/posts/designing-with-constraints");
});

test("the palette speaks Chinese and finds Chinese posts", async ({ page }) => {
	await open(page, "/zh");
	await page.keyboard.press("ControlOrMeta+k");
	await page.getByRole("combobox").fill("限制");
	await expect(page.getByRole("option", { name: /在限制中做设计/u })).toBeVisible();
	await page.keyboard.press("ArrowDown");
	await page.keyboard.press("Enter");
	await expect(page).toHaveURL("/zh/posts/designing-with-constraints");
});

test("each language has its own feed", async ({ request }) => {
	const { body } = await fetchPath(request, "/zh/rss.xml");
	expect(body).toContain("<language>zh-cn</language>");
	expect(body).toContain("在限制中做设计");
	expect(body).not.toContain("Designing");
	const home = await fetchPath(request, "/zh");
	expect(attrValues(home.body, "link", "href").some((h) => h.endsWith("/zh/rss.xml"))).toBe(true);
	const english = await fetchPath(request, "/rss.xml");
	expect(english.body).not.toMatch(/\p{Script=Han}/u);
});
