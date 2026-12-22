import { isSafeHref } from "emdash";
import { describe, expect, it } from "vite-plus/test";

import { ROUTES } from "../e2e/routes";
import { allEntries, collectionOf, portableTextOf, seed } from "./support/seed";
import {
	collectLinks,
	collectNodes,
	isPublicFile,
	pageRoutes,
	read,
	resolvesToPage,
	walk,
} from "./support/site";

const pages = pageRoutes();
const isInternal = (href: string) => href.startsWith("/") && !href.startsWith("//");

/** Internal links that the seeded content points at, with where they came from. */
const seededLinks = [
	...allEntries().flatMap(({ collection, entry }) =>
		collectLinks(portableTextOf(entry, collectionOf(collection))).map((href) => ({
			from: `${collection}/${entry.slug}`,
			href,
		})),
	),
	...(seed.sections ?? []).flatMap((s) =>
		collectLinks(s.content).map((href) => ({ from: `section:${s.slug}`, href })),
	),
	...(seed.widgetAreas ?? []).flatMap((a) =>
		collectLinks(a.widgets).map((href) => ({ from: `widgets:${a.name}`, href })),
	),
];

describe("menus", () => {
	const items = (seed.menus ?? []).flatMap((m) => m.items.map((item) => ({ menu: m.name, item })));

	it("defines the primary menu, which Base.astro renders", () => {
		expect(seed.menus?.map((m) => m.name)).toContain("primary");
		expect(read("src/layouts/Base.astro")).toContain('getMenuWithCacheHint("primary", { locale })');
	});

	it.each(items.map(({ menu, item }) => [`${menu}: ${item.label}`, item] as const))(
		"%s links to a real page",
		(_name, item) => {
			expect(item.type).toBe("custom");
			expect(resolvesToPage(item.url ?? "", pages), item.url).toBe(true);
		},
	);

	it("labels every item and keeps labels unique within a menu", () => {
		for (const menu of seed.menus ?? []) {
			const labels = menu.items.map((i) => i.label);
			for (const label of labels) {
				expect(label?.trim().length ?? 0).toBeGreaterThan(0);
			}
			expect(new Set(labels).size).toBe(labels.length);
		}
	});

	it("keeps every menu item URL unique", () => {
		for (const menu of seed.menus ?? []) {
			const urls = menu.items.map((i) => i.url);
			expect(new Set(urls).size).toBe(urls.length);
		}
	});

	it("links only to published content", () => {
		const drafts = new Set(
			allEntries()
				.filter((e) => e.entry.status === "draft")
				.map((e) => e.entry.slug),
		);
		for (const { item } of items) {
			expect(drafts.has(item.url?.split("/").pop()), item.url).toBe(false);
		}
	});

	it("links the About item to a page that exists in the seed", () => {
		const about = items.find((i) => i.item.label === "About")?.item;
		const slug = about?.url?.split("/").pop();
		expect(seed.content?.pages?.some((p) => p.slug === slug)).toBe(true);
	});
});

describe("links inside seeded Portable Text", () => {
	it("every internal link resolves to a page", () => {
		for (const { from, href } of seededLinks.filter((l) => isInternal(l.href))) {
			expect(resolvesToPage(href, pages), `${from} → ${href}`).toBe(true);
		}
	});

	it("every internal link to content points at content that exists and is published", () => {
		const published = new Set(
			allEntries()
				.filter((e) => e.entry.status !== "draft")
				.map((e) => `/${e.collection}/${e.entry.slug}`),
		);
		for (const { from, href } of seededLinks.filter((l) =>
			/^\/(posts|projects|docs|pages)\//u.test(l.href),
		)) {
			expect(published.has(href.split(/[?#]/u)[0] ?? ""), `${from} → ${href}`).toBe(true);
		}
	});

	it("every external link uses https", () => {
		for (const { from, href } of seededLinks.filter(
			(l) => !isInternal(l.href) && !l.href.startsWith("#"),
		)) {
			if (/^mailto:|^tel:/u.test(href)) {
				continue;
			}
			expect(new URL(href).protocol, `${from} → ${href}`).toBe("https:");
		}
	});

	it("every link would survive the site's href sanitiser unchanged", () => {
		for (const { from, href } of seededLinks) {
			expect(isSafeHref(href), `${from} → ${href}`).toBe(true);
		}
	});

	it("covers button blocks and mark definitions alike (collector self-check)", () => {
		const fixture = [
			{ _type: "button", label: "x", url: "/posts" },
			{ _type: "block", markDefs: [{ _type: "link", _key: "a", href: "/notes" }], children: [] },
		];
		expect(collectLinks(fixture)).toStrictEqual(["/posts", "/notes"]);
		expect(collectNodes(fixture)).toHaveLength(3);
	});

	it("flags a dangling link (mutation)", () => {
		expect(resolvesToPage("/posts/../admin-typo", pages)).toBe(false);
		expect(resolvesToPage("/blog/hello", pages)).toBe(false);
		expect(isSafeHref("javascript:alert(1)")).toBe(false);
	});
});

describe("project links", () => {
	const projects = seed.content?.projects ?? [];

	it("uses sanitiser-safe https urls for url and repo", () => {
		for (const p of projects) {
			for (const key of ["url", "repo"]) {
				const value = p.data[key];
				if (typeof value === "string") {
					expect(isSafeHref(value), `${p.slug}.${key}`).toBe(true);
				}
			}
		}
	});

	it("keeps repo and url on different addresses when both are set", () => {
		for (const p of projects.filter((x) => x.data.url && x.data.repo)) {
			expect(p.data.url).not.toBe(p.data.repo);
		}
	});
});

describe("literal internal links in the source", () => {
	const files = walk(
		"src",
		(f) => /\.(astro|tsx|ts)$/u.test(f) && !f.includes("vendor") && !f.includes("/theme/"),
	);
	const found = files.flatMap((file) => {
		const source = read(file);
		return [
			...source.matchAll(/\b(?:href|to)(?:=|: ?)["'`](\/[^"'`]*)["'`]/gu),
			...source.matchAll(/\blocalePath\([\w.()]+, "(\/[^"]*)"/gu),
		].map((m) => ({
			file,
			href: (m[1] ?? "").replaceAll(/\$\{[^}]*\}/gu, "__PARAM__"),
		}));
	});

	it("finds a meaningful number of links to check", () => {
		expect(found.length).toBeGreaterThan(15);
	});

	it("resolves every hard-coded href to a page, a dynamic route, or an EmDash route", () => {
		for (const { file, href } of found.filter((f) => !f.href.startsWith("/virtual:"))) {
			expect(resolvesToPage(href, pages) || isPublicFile(href), `${file}: ${href}`).toBe(true);
		}
	});

	it("only links to routes that tests/e2e/routes.ts also knows (static ones)", () => {
		const staticLinks = found.map((f) => f.href).filter((h) => !h.includes("__PARAM__"));
		for (const href of staticLinks.filter(
			(h) => !h.startsWith("/_emdash") && !h.startsWith("/virtual:") && !isPublicFile(h),
		)) {
			expect(
				ROUTES.includes(href) || ["/rss.xml", "/og/site.jpg", "/404"].includes(href),
				href,
			).toBe(true);
		}
	});

	it("accepts a file in public/ and rejects one that is missing (mutation)", () => {
		expect(isPublicFile("/favicon.ico")).toBe(true);
		expect(isPublicFile("/favicon.ico?v=2")).toBe(true);
		expect(isPublicFile("/no-such-icon.png")).toBe(false);
		expect(isPublicFile("/../package.json")).toBe(false);
		expect(isPublicFile("/")).toBe(false);
	});

	it("never hard-codes an absolute URL to the site's own pages", () => {
		for (const file of files) {
			expect(read(file), file).not.toMatch(/href=["']https?:\/\/localhost/u);
		}
	});
});
