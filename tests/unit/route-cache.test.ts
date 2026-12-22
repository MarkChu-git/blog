import { readdirSync } from "node:fs";

import { describe, expect, it } from "vite-plus/test";

import { routeRules } from "../../config/route-cache";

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
	.filter((route) => route !== "/404");

describe("the page cache", () => {
	it("has a rule for every page, in both languages", () => {
		for (const page of pages) {
			expect(routeRules, page).toHaveProperty([page]);
			if (!page.startsWith("/zh")) {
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

	it("never covers the admin, its API or the images", () => {
		for (const route of Object.keys(routeRules)) {
			expect(route).not.toMatch(/^\/(?:_|\[)/u);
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
