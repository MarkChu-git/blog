import { describe, expect, it } from "vite-plus/test";

import { splitLocale } from "../../src/i18n/locale";
import { ARTICLES, CHINESE_ROUTES, ROUTES } from "../e2e/routes";
import { isPageOfItsOwn } from "../support/page-words";
import { allEntries, seed } from "./support/seed";
import {
	matchesPattern,
	normalisePath,
	pageRoutes,
	read,
	resolvesToPage,
	walk,
	type PageRoute,
} from "./support/site";

/**
 * Pages that are deliberately not in the e2e route matrix, and the spec that exercises each one
 * instead. The test below fails if a spec stops mentioning its page, so an exemption cannot rot
 * into "nobody tests this".
 */
const EXEMPT: Record<string, { reason: string; coveredBy: string; mention: RegExp }> = {
	"/404": {
		reason: "error page: reached only by an unknown URL",
		coveredBy: "tests/e2e/smoke.spec.ts",
		mention: /404/u,
	},
	"/zh/search.json": {
		reason: "JSON for the command palette, not a page",
		coveredBy: "tests/e2e/i18n.spec.ts",
		mention: /\/zh\/search\.json/u,
	},
	"/og/site.jpg": {
		reason: "a picture, not an HTML page",
		coveredBy: "tests/e2e/share-card.spec.ts",
		mention: /\/og\/site\.jpg/u,
	},
	"/og/[collection]/[slug].jpg": {
		reason: "a picture, not an HTML page",
		coveredBy: "tests/e2e/share-card.spec.ts",
		mention: /\/og\/posts\/[\w-]+\.jpg/u,
	},
	"/rss.xml": {
		reason: "XML feed, not an HTML page the matrix can axe-scan",
		coveredBy: "tests/e2e/smoke.spec.ts",
		mention: /\/rss\.xml/u,
	},
};

/**
 * A page route is covered when its static path is in ROUTES, or (if dynamic) some ROUTES entry
 * matches it.
 */
function isCovered(pattern: string, routes: readonly string[]): boolean {
	return routes.some((route) => matchesPattern(pattern, normalisePath(route)));
}

function uncovered(pages: PageRoute[], routes: readonly string[]): string[] {
	return pages.map((p) => p.pattern).filter((p) => !isCovered(p, routes) && !(p in EXEMPT));
}

const pages = pageRoutes();

const published = (collection: string) =>
	allEntries()
		.filter((e) => e.collection === collection && e.entry.status !== "draft")
		.map((e) => e.entry.slug);

describe("every page in src/pages is in the e2e route matrix", () => {
	it("finds the pages to check", () => {
		expect(pages.length).toBeGreaterThanOrEqual(15);
	});

	it.each(pages.map((p) => [p.pattern, p] as const))(
		"%s is covered by ROUTES or explicitly exempt",
		(pattern) => {
			expect(
				isCovered(pattern, ROUTES) || pattern in EXEMPT,
				`${pattern} has no e2e coverage`,
			).toBe(true);
		},
	);

	it("reports nothing uncovered for the real tree", () => {
		expect(uncovered(pages, ROUTES)).toStrictEqual([]);
	});

	it("covers every page in Chinese too", () => {
		const chinese = CHINESE_ROUTES.map((route) => splitLocale(route).path);
		expect(uncovered(pages, chinese)).toStrictEqual([]);
	});

	it("fails when a new page is added without tests (mutation)", () => {
		const withNewPage = [...pages, { file: "src/pages/pricing.astro", pattern: "/pricing" }];
		expect(uncovered(withNewPage, ROUTES)).toStrictEqual(["/pricing"]);
	});

	it("fails when a dynamic page loses all its routes (mutation)", () => {
		const withoutPosts = ROUTES.filter((r) => !r.startsWith("/posts/"));
		expect(uncovered(pages, withoutPosts)).toStrictEqual(["/posts/[slug]"]);
	});

	it("fails when a static page is dropped from ROUTES (mutation)", () => {
		expect(
			uncovered(
				pages,
				ROUTES.filter((r) => r !== "/archive"),
			),
		).toStrictEqual(["/archive"]);
	});
});

describe("exemptions", () => {
	it.each(Object.entries(EXEMPT))(
		"%s is exempt for a stated reason and is still exercised by %j",
		(route, info) => {
			expect(info.reason.length).toBeGreaterThan(10);
			expect(
				pages.map((p) => p.pattern),
				`${route} no longer exists; delete the exemption`,
			).toContain(route);
			expect(isCovered(route, ROUTES), `${route} is in ROUTES now; delete the exemption`).toBe(
				false,
			);
			expect(read(info.coveredBy), `${info.coveredBy} must still exercise ${route}`).toMatch(
				info.mention,
			);
		},
	);

	it("cites spec files that exist", () => {
		const specs = new Set(walk("tests/e2e", (f) => f.endsWith(".spec.ts")));
		for (const info of Object.values(EXEMPT)) {
			expect(specs.has(info.coveredBy), info.coveredBy).toBe(true);
		}
	});

	it("exempts nothing that the matrix already covers (mutation: adding it would be flagged)", () => {
		expect(isCovered("/404", [...ROUTES, "/404"])).toBe(true);
	});
});

describe("every ROUTES entry is a real page", () => {
	it.each(ROUTES.map((r) => [r] as const))("%s is served by a file in src/pages", (route) => {
		expect(resolvesToPage(route, pages), route).toBe(true);
	});

	it("has no duplicates", () => {
		expect(new Set(ROUTES).size).toBe(ROUTES.length);
	});

	it("only has absolute paths without query strings or trailing slashes", () => {
		for (const route of ROUTES) {
			expect(route.startsWith("/"), route).toBe(true);
			expect(route, route).toBe(normalisePath(route));
		}
	});

	it("does not list a route that no page serves (mutation)", () => {
		expect(resolvesToPage("/definitely-not-a-page", pages)).toBe(false);
	});
});

describe("the route matrix stays in step with the seed", () => {
	it("includes a page route for every seeded page, post, project and doc", () => {
		for (const [collection, prefix] of [
			["pages", "/pages"],
			["posts", "/posts"],
			["projects", "/projects"],
			["docs", "/docs"],
		] as const) {
			for (const slug of published(collection).filter(
				(s) => collection !== "pages" || isPageOfItsOwn(s),
			)) {
				expect(ROUTES, `${prefix}/${slug}`).toContain(`${prefix}/${slug}`);
			}
		}
	});

	it("includes a route for every taxonomy term that has a public archive page", () => {
		for (const [taxonomy, prefix] of [
			["category", "/category"],
			["tag", "/tag"],
			["series", "/series"],
		] as const) {
			for (const term of seed.taxonomies?.find((t) => t.name === taxonomy)?.terms ?? []) {
				expect(ROUTES).toContain(`${prefix}/${term.slug}`);
			}
		}
	});

	it("has no route for notes or sections, which have no detail or archive page", () => {
		expect(ROUTES.some((r) => r.startsWith("/notes/"))).toBe(false);
		expect(ROUTES.some((r) => r.startsWith("/section/"))).toBe(false);
	});

	it("derives ARTICLES from the post routes only", () => {
		expect(ARTICLES.length).toBeGreaterThan(0);
		expect(ARTICLES.every((a) => /^(?:\/zh)?\/posts\//u.test(a) && ROUTES.includes(a))).toBe(true);
		expect(ARTICLES).toHaveLength(published("posts").length);
	});

	it("lists the static pages first so a failing matrix reports them before content", () => {
		expect(ROUTES.slice(0, 8)).toStrictEqual([
			"/",
			"/posts",
			"/notes",
			"/series",
			"/projects",
			"/docs",
			"/search",
			"/archive",
		]);
	});
});
