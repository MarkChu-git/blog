import { describe, expect, it } from "vite-plus/test";

import { splitLocale } from "../../src/i18n/locale";
import { ARTICLES, CHINESE_ROUTES, ROUTE_KINDS, ROUTES } from "../e2e/routes";
import { ownPages, published, termsOf } from "../support/demo";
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
	"/search.json": {
		reason: "JSON for the command palette, not a page",
		coveredBy: "tests/e2e/http-search.spec.ts",
		mention: /\/search\.json/u,
	},
	"/sitemap.xml": {
		reason: "XML for search engines, not a page",
		coveredBy: "tests/e2e/http-feeds.spec.ts",
		mention: /\/sitemap\.xml/u,
	},
	"/posts/[slug].md": {
		reason: "the same entry as Markdown, for agents",
		coveredBy: "tests/e2e/http-markdown.spec.ts",
		mention: /\/posts\/\[slug\]\.md/u,
	},
	"/docs/[slug].md": {
		reason: "the same entry as Markdown, for agents",
		coveredBy: "tests/e2e/http-markdown.spec.ts",
		mention: /\/docs\/\[slug\]\.md/u,
	},
	"/pages/[slug].md": {
		reason: "the same entry as Markdown, for agents",
		coveredBy: "tests/e2e/http-markdown.spec.ts",
		mention: /\/pages\/\[slug\]\.md/u,
	},
	"/llms.txt": {
		reason: "a list for agents, not a page",
		coveredBy: "tests/e2e/http-markdown.spec.ts",
		mention: /\/llms\.txt/u,
	},
	"/robots.txt": {
		reason: "text for search engines, not a page",
		coveredBy: "tests/e2e/http-feeds.spec.ts",
		mention: /\/robots\.txt/u,
	},
	"/api/health": {
		reason: "asked by a service that watches the site, answers no reader",
		coveredBy: "tests/e2e/http-errors.spec.ts",
		mention: /\/api\/health/u,
	},
	"/api/inkstone": {
		reason: "called by Inkstone, answers no reader",
		coveredBy: "tests/e2e/http-errors.spec.ts",
		mention: /\/api\/inkstone/u,
	},
	"/draft/[space]/[key]": {
		reason: "opened from Inkstone with a key that is made for it",
		coveredBy: "tests/e2e/http-errors.spec.ts",
		mention: /\/draft\/blog\//u,
	},
	"/en/[...path]": {
		reason: "only leads to the address without a prefix",
		coveredBy: "tests/e2e/http-errors.spec.ts",
		mention: /`\/en\$/u,
	},
	"/notes/[slug]": {
		reason: "only leads to the note's place on /notes",
		coveredBy: "tests/e2e/http-errors.spec.ts",
		mention: /PATH\.note/u,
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
	"/embed/post": {
		reason: "a post of another site, shown in a frame of a page that is covered",
		coveredBy: "tests/e2e/embeds.spec.ts",
		mention: /\/embed\/post/u,
	},
	"/embed/film": {
		reason: "only leads to the file of a film in a post",
		coveredBy: "tests/e2e/embeds.spec.ts",
		mention: /\/embed\/film/u,
	},
	"/og/link.webp": {
		reason: "a picture, not an HTML page",
		coveredBy: "tests/e2e/embeds.spec.ts",
		mention: /\/og\/link\.webp/u,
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

	it("looks at one of every page for a change, in both languages, and at a post with a cover", () => {
		const kinds = ROUTE_KINDS.map((route) => splitLocale(route));
		for (const locale of ["en", "zh"]) {
			const paths = kinds.filter((kind) => kind.locale === locale).map((kind) => kind.path);
			expect(uncovered(pages, paths), locale).toStrictEqual([]);
		}
		const withCover = published("posts").filter((post) => post.cover);
		expect(withCover.some((post) => ROUTE_KINDS.includes(`/posts/${post.slug}`))).toBe(true);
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

describe("the route matrix stays in step with the demo texts", () => {
	it("includes a route for every page, post and doc", () => {
		for (const { folder, slug } of [...ownPages(), ...published("posts"), ...published("docs")]) {
			expect(ROUTES).toContain(`/${folder}/${slug}`);
		}
	});

	it("includes a route for every tag, series and category with something in it", () => {
		for (const taxonomy of ["category", "tag", "series"] as const) {
			expect(termsOf(taxonomy).length).toBeGreaterThan(0);
			for (const { slug } of termsOf(taxonomy)) {
				expect(ROUTES).toContain(`/${taxonomy}/${slug}`);
			}
		}
	});

	it("has no route for a note, which only has a place on /notes", () => {
		expect(ROUTES.some((r) => r.startsWith("/notes/"))).toBe(false);
	});

	it("derives ARTICLES from the post routes only", () => {
		expect(ARTICLES.length).toBeGreaterThan(0);
		expect(ARTICLES.every((a) => /^(?:\/zh)?\/posts\//u.test(a) && ROUTES.includes(a))).toBe(true);
		expect(ARTICLES).toHaveLength(published("posts").length + published("posts", "zh").length);
	});

	it("lists the static pages first so a failing matrix reports them before content", () => {
		expect(ROUTES.slice(0, 7)).toStrictEqual([
			"/",
			"/posts",
			"/notes",
			"/series",
			"/docs",
			"/search",
			"/archive",
		]);
	});
});
