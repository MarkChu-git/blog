import { describe, expect, it } from "vite-plus/test";

import {
	collectLinks,
	collectNodes,
	isInjected,
	matchesPattern,
	normalisePath,
	pageRoutes,
	resolvesToPage,
	routeFromFile,
	walk,
} from "./support/site";

/**
 * The helpers every other schema check relies on; if they were wrong the checks would pass
 * vacuously.
 */
describe("routeFromFile", () => {
	it.each([
		["src/pages/index.astro", "/"],
		["src/pages/posts/index.astro", "/posts"],
		["src/pages/posts/[slug].astro", "/posts/[slug]"],
		["src/pages/rss.xml.ts", "/rss.xml"],
		["src/pages/404.astro", "/404"],
		["src/pages/docs/guide/[id].astro", "/docs/guide/[id]"],
	])("%s → %s", (file, route) => {
		expect(routeFromFile(file)).toBe(route);
	});
});

describe("normalisePath", () => {
	it.each([
		["/posts/", "/posts"],
		["/posts?x=1", "/posts"],
		["/posts#top", "/posts"],
		["/posts/a/?x#y", "/posts/a"],
		["/", "/"],
		["", "/"],
		["/#x", "/"],
	])("%j → %j", (input, output) => {
		expect(normalisePath(input)).toBe(output);
	});
});

describe("matchesPattern", () => {
	it("matches a parameter against exactly one non-empty segment", () => {
		expect(matchesPattern("/posts/[slug]", "/posts/hello")).toBe(true);
		expect(matchesPattern("/posts/[slug]", "/posts/")).toBe(false);
		expect(matchesPattern("/posts/[slug]", "/posts")).toBe(false);
		expect(matchesPattern("/posts/[slug]", "/posts/a/b")).toBe(false);
	});

	it("requires static segments to match exactly", () => {
		expect(matchesPattern("/posts/[slug]", "/notes/hello")).toBe(false);
		expect(matchesPattern("/search", "/search")).toBe(true);
		expect(matchesPattern("/search", "/searches")).toBe(false);
	});
});

describe("resolvesToPage", () => {
	const routes = [
		{ file: "a", pattern: "/" },
		{ file: "b", pattern: "/posts" },
		{ file: "c", pattern: "/posts/[slug]" },
	];

	it("accepts known static and dynamic routes, ignoring query, hash and trailing slash", () => {
		for (const path of ["/", "/posts", "/posts/", "/posts/x?y=1", "/posts/x#z"]) {
			expect(resolvesToPage(path, routes), path).toBe(true);
		}
	});

	it("rejects unknown routes", () => {
		for (const path of ["/nope", "/posts/x/y", "/post/x"]) {
			expect(resolvesToPage(path, routes), path).toBe(false);
		}
	});

	it("trusts EmDash's own routes", () => {
		expect(isInjected("/_emdash/admin")).toBe(true);
		expect(resolvesToPage("/_emdash/api/anything", routes)).toBe(true);
		expect(isInjected("/emdash")).toBe(false);
	});
});

describe("collectLinks / collectNodes", () => {
	const tree = [
		{
			_type: "block",
			markDefs: [{ _type: "link", _key: "m", href: "/posts/a" }],
			children: [{ _type: "span", text: "x", marks: ["m"] }],
		},
		{ _type: "button", label: "go", url: "https://example.com" },
		{
			_type: "callout",
			body: "nested",
			children: [{ _type: "block", markDefs: [{ _type: "link", href: "/deep" }] }],
		},
	];

	it("finds links in mark definitions, block fields and deep nesting", () => {
		expect(collectLinks(tree)).toStrictEqual(["/posts/a", "https://example.com", "/deep"]);
	});

	it("ignores non-string link values", () => {
		expect(collectLinks([{ href: 3 }, { url: null }])).toStrictEqual([]);
	});

	it("lists every typed node depth-first", () => {
		expect(collectNodes(tree).map((n) => n._type)).toStrictEqual([
			"block",
			"link",
			"span",
			"button",
			"callout",
			"block",
			"link",
		]);
	});
});

describe("page discovery", () => {
	it("finds the site's real pages", () => {
		const patterns = pageRoutes().map((r) => r.pattern);
		expect(patterns).toContain("/");
		expect(patterns).toContain("/posts/[slug]");
		expect(patterns).toContain("/rss.xml");
	});

	it("walk returns sorted repo-relative paths and honours the filter", () => {
		const files = walk("src/pages", (f) => f.endsWith(".astro"));
		expect(files).toStrictEqual(files.toSorted());
		expect(files.every((f) => f.startsWith("src/pages/") && f.endsWith(".astro"))).toBe(true);
	});
});
