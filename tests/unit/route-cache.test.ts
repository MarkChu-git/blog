import { readdirSync } from "node:fs";

import { describe, expect, it } from "vite-plus/test";

import { routeRules } from "../../config/route-cache";

/** Nobody keeps these: errors, what is being written, calls, and addresses that lead elsewhere. */
const UNCACHED = new Set([
	"/404",
	"/draft/[space]/[key]",
	"/api/health",
	"/api/inkstone",
	"/en/[...path]",
	"/embed/film",
	"/robots.txt",
]);

/** The same for a reader of either language. */
const ONE_FOR_BOTH = new Set(["/sitemap.xml", "/llms.txt", "/embed/post"]);

const pages = readdirSync("src/pages", { recursive: true, encoding: "utf8" })
	.filter((file) => /\.(?:astro|ts)$/u.test(file))
	.map((file) =>
		file
			.replaceAll("\\", "/")
			.replace(/^/u, "/")
			.replace(/\.(?:astro|ts)$/u, "")
			.replace(/\/index$/u, ""),
	)
	.map((route) => (route === "" ? "/" : route))
	.filter((route) => !UNCACHED.has(route));

describe("the page cache", () => {
	it("asks for a post of another site again within the hour: that site tells nobody of a change", () => {
		expect(routeRules["/embed/post"].maxAge).toBeLessThanOrEqual(3600);
	});

	it("has a rule for every page, in both languages", () => {
		for (const page of pages) {
			expect(routeRules, page).toHaveProperty([page]);
			if (!ONE_FOR_BOTH.has(page)) {
				expect(routeRules).toHaveProperty([page === "/" ? "/zh" : `/zh${page}`]);
			}
		}
	});

	it("has no rule for a page that is not there", () => {
		for (const route of Object.keys(routeRules)) {
			const own = route.replace(/^\/zh(?=\/|$)/u, "") || "/";
			expect(pages.includes(route) || pages.includes(own), route).toBe(true);
		}
	});

	it("never covers drafts, calls or the images", () => {
		for (const route of Object.keys(routeRules)) {
			expect(route).not.toMatch(/^\/(?:zh\/)?(?:_|\[|draft|api|en\/)/u);
		}
	});

	it("names what each page shows, so that publishing clears it", () => {
		for (const [route, rule] of Object.entries(routeRules)) {
			expect(rule.tags, route).toContain("all");
			expect(rule.tags.length, route).toBeGreaterThan(1);
			expect(rule.maxAge).toBeLessThanOrEqual(86_400);
		}
	});
});
