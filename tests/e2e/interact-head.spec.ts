import { expect, test } from "@playwright/test";

import { PATH, SLUG } from "../support/seed-content";
import { open, POSTS, PROJECTS } from "./interact-support";

const SAMPLE = [
	"/",
	"/posts",
	POSTS[0]?.path ?? "/posts",
	"/notes",
	"/projects",
	PROJECTS[0]?.path ?? "/projects",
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
	test("speculation rules prerender internal links, but never the admin, the feed or search", async ({
		page,
	}) => {
		await page.goto("/");
		const raw = await page.locator('script[type="speculationrules"]').textContent();
		const rules = JSON.parse(raw ?? "{}") as {
			prerender: { where: { and: unknown[] }; eagerness: string }[];
		};
		expect(rules.prerender).toHaveLength(1);
		const [rule] = rules.prerender;
		expect(rule.eagerness).toBe("moderate");
		const flat = JSON.stringify(rule.where);
		expect(flat).toContain('"href_matches":"/*"');
		for (const excluded of ["/_emdash/*", "/rss.xml", "/search*"]) {
			expect(flat, excluded).toContain(excluded);
		}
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

	test("an anonymous visitor is never shown an Admin link", async ({ page }) => {
		await open(page, "/");
		await expect(page.getByRole("link", { name: "Admin" })).toHaveCount(0);
		await expect(page.locator('a[href^="/_emdash/admin"]')).toHaveCount(0);
	});
});
