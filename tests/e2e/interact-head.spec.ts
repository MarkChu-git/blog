import { expect, test } from "@playwright/test";

import { PATH, SLUG } from "../support/picks";
import { open, POSTS } from "./interact-support";

const SAMPLE = [
	"/",
	"/posts",
	POSTS[0]?.path ?? "/posts",
	"/notes",
	"/series",
	"/series/inkstone-from-scratch",
	"/docs",
	PATH.doc,
	"/search",
	"/archive",
	"/tag/webdev",
	PATH.page,
];

test.describe("feed discovery", () => {
	test("every kind of page advertises the RSS feed in <head> for readers and browsers", async ({
		page,
	}) => {
		for (const path of SAMPLE) {
			await page.goto(path);
			const link = page.locator('head link[rel="alternate"][type="application/rss+xml"]');
			await expect(link, path).toHaveCount(1);
			await expect(link, path).toHaveAttribute("href", /\/rss\.xml$/u);
			await expect(link, path).toHaveAttribute("title", /\S/u);
		}
	});

	test("the advertised feed is valid RSS and lists exactly the published posts", async ({
		page,
		request,
	}) => {
		await page.goto("/");
		const href = await page
			.locator('head link[rel="alternate"][type="application/rss+xml"]')
			.getAttribute("href");
		expect(href).toBeTruthy();
		const res = await request.get(href ?? "/rss.xml");
		expect(res.status()).toBe(200);
		expect(res.headers()["content-type"]).toMatch(/xml/u);
		const xml = await res.text();
		const links = [...xml.matchAll(/<item>[\s\S]*?<link>([^<]+)<\/link>/gu)].map((m) => m[1]);
		expect(links.map((l) => new URL(l).pathname).toSorted()).toEqual(
			POSTS.map((p) => p.path).toSorted(),
		);
		expect(xml).not.toContain(SLUG.draft);
		expect(xml).toMatch(/<atom:link [^>]*rel="self"/u);
	});
});

test.describe("document head", () => {
	test("speculation rules make only the other language ready: the rest changes without loading", async ({
		page,
	}) => {
		await page.goto("/");
		const raw = await page.locator('script[type="speculationrules"]').textContent();
		expect(JSON.parse(raw ?? "{}")).toEqual({
			prerender: [{ where: { selector_matches: "[data-other-language]" }, eagerness: "moderate" }],
		});
	});

	test("the pages of the menu, and a few of those on the screen, are fetched before anybody presses one", async ({
		page,
	}) => {
		const ahead: string[] = [];
		page.on("request", (request) => {
			if (request.resourceType() === "fetch") {
				ahead.push(new URL(request.url()).pathname);
			}
		});
		await page.goto("/posts");
		const menu = ["/", "/notes", "/pages/about", "/series"];
		await expect.poll(() => ahead.filter((path) => menu.includes(path)).toSorted()).toEqual(menu);
		await expect.poll(() => ahead.filter((path) => path.startsWith("/posts/")).length).toBe(6);
		expect(new Set(ahead).size, "each of them once").toBe(ahead.length);
	});

	test("zooming is not disabled and the page declares its language and viewport", async ({
		page,
	}) => {
		await open(page, "/");
		await expect(page.locator("html")).toHaveAttribute("lang", "en");
		const viewport = (await page.locator('meta[name="viewport"]').getAttribute("content")) ?? "";
		expect(viewport).toContain("width=device-width");
		expect(viewport).not.toMatch(/user-scalable\s*=\s*(no|0)/u);
		expect(viewport).not.toMatch(/maximum-scale\s*=\s*1(\.0)?(?!\d)/u);
	});
});
