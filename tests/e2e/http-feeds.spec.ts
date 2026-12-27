import { expect, test, type APIRequestContext } from "@playwright/test";

import { splitLocale } from "../../src/i18n/locale";
import { PATH } from "../support/picks";
import {
	SITE,
	child,
	childText,
	children,
	drafts,
	fetchPath,
	published,
	parseXml,
	bodyOf,
	finalStatusOf,
	statusOf,
} from "./http-util";
import { ROUTES } from "./routes";

// RSS, sitemaps, robots.txt and the usual discovery files.

const RSS_ITEM_LIMIT = 20;
const RFC_822 = /^[A-Z][a-z]{2}, \d{2} [A-Z][a-z]{2} \d{4} \d{2}:\d{2}:\d{2} GMT$/u;
const publishedPosts = published("posts");
const expectedItems = publishedPosts.slice(0, RSS_ITEM_LIMIT);

async function loadRss(request: APIRequestContext) {
	const res = await request.get("/rss.xml");
	const xml = await res.text();
	const rss = parseXml(xml);
	const channel = child(rss, "channel");
	if (!channel) {
		throw new Error("RSS has no channel");
	}
	return { res, xml, rss, channel, items: children(channel, "item") };
}

test.describe("RSS /rss.xml", () => {
	test("is 200 application/rss+xml and well-formed XML with an rss 2.0 root", async ({
		request,
	}) => {
		const { res, xml, rss } = await loadRss(request);
		expect(res.status()).toBe(200);
		expect(res.headers()["content-type"]).toBe("application/rss+xml; charset=utf-8");
		expect(xml.startsWith('<?xml version="1.0" encoding="UTF-8"?>')).toBe(true);
		expect(rss.name).toBe("rss");
		expect(rss.attrs.version).toBe("2.0");
		expect(rss.attrs["xmlns:atom"]).toBe("http://www.w3.org/2005/Atom");
		expect(children(rss, "channel")).toHaveLength(1);
	});

	test("channel metadata, self link and build date are correct", async ({ request, baseURL }) => {
		const { channel } = await loadRss(request);
		const origin = new URL(baseURL ?? "").origin;
		expect(childText(channel, "title")).toBe(SITE.title);
		expect(childText(channel, "description")).toBe(SITE.tagline);
		expect(childText(channel, "link")).toBe(origin);
		expect(childText(channel, "language")).toMatch(/^[a-z]{2}(?:-[a-z]{2})?$/iu);
		const self = child(channel, "atom:link");
		expect(self?.attrs.rel).toBe("self");
		expect(self?.attrs.type).toBe("application/rss+xml");
		expect(self?.attrs.href).toBe(`${origin}/rss.xml`);
		const raw = childText(channel, "lastBuildDate");
		expect(raw).toMatch(RFC_822);
		expect(Date.parse(raw)).toBeLessThanOrEqual(Date.now() + 60_000);
	});

	test("one item per published post, each with title, link, guid, pubDate and description", async ({
		request,
	}) => {
		const { items } = await loadRss(request);
		expect(items).toHaveLength(expectedItems.length);
		for (const item of items) {
			for (const field of ["title", "link", "guid", "pubDate", "description"]) {
				expect.soft(childText(item, field), `${childText(item, "link")} <${field}>`).not.toBe("");
			}
			const guid = child(item, "guid");
			expect.soft(guid?.attrs.isPermaLink).toBe("true");
			expect.soft(guid?.text.trim()).toBe(childText(item, "link"));
		}
	});

	test("item set equals the published posts and excludes drafts", async ({ request }) => {
		const { items } = await loadRss(request);
		const slugs = items.map((i) => new URL(childText(i, "link")).pathname.replace("/posts/", ""));
		expect(new Set(slugs).size).toBe(slugs.length);
		expect([...slugs].toSorted()).toEqual(expectedItems.map((e) => e.slug).toSorted());
		for (const draft of drafts("posts")) {
			expect(slugs).not.toContain(draft.slug);
		}
	});

	test("titles and descriptions round-trip the text and are escaped, never raw", async ({
		request,
	}) => {
		const { items, xml } = await loadRss(request);
		const bySlug = new Map(publishedPosts.map((p) => [p.slug, p]));
		for (const item of items) {
			const slug = new URL(childText(item, "link")).pathname.replace("/posts/", "");
			const post = bySlug.get(slug);
			expect.soft(childText(item, "title"), slug).toBe(post?.title);
			expect.soft(childText(item, "description"), slug).toBe(post?.excerpt);
		}
		const body = xml.slice(xml.indexOf("<item>"));
		expect(body).not.toMatch(/&(?!(?:amp|lt|gt|quot|apos|#\d+);)/u);
		for (const m of body.matchAll(/<(title|description)>([^<]*)<\/\1>/gu)) {
			expect(m[2]).not.toMatch(/[<>]/u);
		}
		// The excerpts contain apostrophes, which the feed escapes as &apos;.
		expect(body).toContain("&apos;");
	});

	test("pubDate is RFC 822 and items are newest first", async ({ request }) => {
		const { items } = await loadRss(request);
		const times = items.map((i) => {
			const raw = childText(i, "pubDate");
			expect(raw).toMatch(RFC_822);
			return Date.parse(raw);
		});
		for (const t of times) {
			expect(Number.isNaN(t)).toBe(false);
		}
		expect(times).toEqual([...times].toSorted((a, b) => b - a));
	});

	test("every item link resolves to a 200 HTML post page", async ({ request }) => {
		const { items } = await loadRss(request);
		for (const item of items) {
			const link = new URL(childText(item, "link"));
			const { status, headers, body } = await fetchPath(request, link.pathname);
			expect.soft(status, link.pathname).toBe(200);
			expect.soft(headers["content-type"], link.pathname).toMatch(/text\/html/u);
			expect.soft(body, link.pathname).toContain(`href="${link.origin}${link.pathname}"`);
		}
	});

	test("HEAD /rss.xml and trailing-slash variants behave", async ({ request }) => {
		const head = await request.head("/rss.xml");
		expect(head.status()).toBe(200);
		expect(head.headers()["content-type"]).toBe("application/rss+xml; charset=utf-8");
		expect(await statusOf(request, "/rss.xml/")).toBe(404);
	});

	test("every HTML page advertises the feed for autodiscovery", async ({ request }) => {
		for (const path of ["/", "/posts", PATH.post]) {
			const { body } = await fetchPath(request, path);
			expect
				.soft(body, path)
				.toMatch(/<link[^>]+rel="alternate"[^>]+type="application\/rss\+xml"[^>]*>/u);
		}
	});
});

async function urlsOf(request: APIRequestContext, path: string) {
	const res = await request.get(path);
	expect(res.status(), path).toBe(200);
	expect(res.headers()["content-type"], path).toBe("application/xml; charset=utf-8");
	const root = parseXml(await res.text());
	return { root, locs: [...root.children].map((c) => childText(c, "loc")) };
}

/** The published entries of a collection in both languages. */
const listed = (collection: string) =>
	ROUTES.filter((r) => splitLocale(r).path.startsWith(`/${collection}/`)).toSorted();

test.describe("sitemaps", () => {
	test("sitemap.xml is one well-formed list for both languages", async ({ request }) => {
		const { root } = await urlsOf(request, "/sitemap.xml");
		expect(root.name).toBe("urlset");
		expect(root.attrs.xmlns).toBe("http://www.sitemaps.org/schemas/sitemap/0.9");
		expect(await finalStatusOf(request, "/sitemap-nothing.xml")).toBe(404);
	});

	test("it lists exactly the published posts, docs and pages, and the lists", async ({
		request,
	}) => {
		const { locs } = await urlsOf(request, "/sitemap.xml");
		const paths = locs.map((l) => new URL(l).pathname);
		expect(new Set(paths).size).toBe(paths.length);
		for (const collection of ["posts", "docs", "pages"]) {
			const own = paths.filter((p) => splitLocale(p).path.startsWith(`/${collection}/`));
			expect(own.toSorted(), collection).toEqual(listed(collection));
		}
		for (const path of ["/", "/posts", "/notes", "/series", "/docs", "/zh", "/zh/posts"]) {
			expect.soft(paths).toContain(path);
		}
	});

	test("each language of a page names the other one", async ({ request }) => {
		const { root } = await urlsOf(request, "/sitemap.xml");
		const languages = (path: string) => {
			const node = root.children.find((c) => new URL(childText(c, "loc")).pathname === path);
			return children(node ?? root, "xhtml:link").map(({ attrs }) => [
				attrs.hreflang,
				new URL(attrs.href).pathname,
			]);
		};
		const both = [
			["en", PATH.post],
			["zh", `/zh${PATH.post}`],
			["x-default", PATH.post],
		];
		expect(languages(PATH.post)).toEqual(both);
		expect(languages(`/zh${PATH.post}`)).toEqual(both);
		expect(languages("/posts/learning-in-public")).toEqual([]);
	});

	test("every sitemap URL is same-origin, absolute, slash-free and returns 200", async ({
		request,
		baseURL,
	}) => {
		const { root } = await urlsOf(request, "/sitemap.xml");
		const { origin } = new URL(baseURL ?? "");
		for (const node of root.children) {
			const url = new URL(childText(node, "loc"));
			expect.soft(childText(node, "lastmod"), url.href).toMatch(/^(?:\d{4}-\d{2}-\d{2}T.*)?$/u);
			expect.soft(url.origin, url.href).toBe(origin);
			expect.soft(url.pathname === "/" || !url.pathname.endsWith("/"), url.href).toBe(true);
			expect.soft(await statusOf(request, url.pathname), url.href).toBe(200);
		}
	});
});

test.describe("robots.txt and discovery files", () => {
	test("robots.txt is plain text allowing crawlers but not to drafts", async ({ request }) => {
		const res = await request.get("/robots.txt");
		expect(res.status()).toBe(200);
		const text = await res.text();
		expect(text).toMatch(/^User-agent: \*$/mu);
		expect(text).toMatch(/^Allow: \/$/mu);
		expect(text).toMatch(/^Disallow: \/draft\/$/mu);
		expect(text).not.toMatch(/^Disallow: \/\s*$/mu);
	});

	test("robots.txt Sitemap line is absolute and points at a sitemap that resolves", async ({
		request,
	}) => {
		const text = await bodyOf(request, "/robots.txt");
		const line = /^Sitemap: (\S+)$/mu.exec(text)?.[1];
		expect(line).toBeDefined();
		const url = new URL(line ?? "");
		expect(url.pathname).toBe("/sitemap.xml");
		expect(await finalStatusOf(request, url.pathname)).toBe(200);
	});

	test("favicon: either declared and served, or absent everywhere", async ({ request }) => {
		const { body } = await fetchPath(request, "/");
		const icons = [...body.matchAll(/<link[^>]+rel="(?:shortcut )?icon"[^>]*href="([^"]+)"/gu)].map(
			(m) => m[1],
		);
		for (const href of icons) {
			// An inline `data:` icon needs no request and cannot 404.
			if (!href.startsWith("data:")) {
				expect(await finalStatusOf(request, href), href).toBe(200);
			}
		}
		const ico = await request.get("/favicon.ico");
		if (icons.length === 0) {
			test.info().annotations.push({
				type: "finding",
				description: `no <link rel=icon> and /favicon.ico is ${ico.status()}: browsers will 404 on every visit`,
			});
			expect(ico.status()).toBe(404);
			expect(ico.headers()["content-type"]).not.toMatch(/^image\//u);
		} else {
			expect(ico.status()).toBeLessThan(500);
		}
	});

	test("web app manifest: either linked and valid JSON, or absent", async ({ request }) => {
		const { body } = await fetchPath(request, "/");
		const href = /<link[^>]+rel="manifest"[^>]*href="([^"]+)"/u.exec(body)?.[1];
		if (href) {
			const res = await request.get(href);
			expect(res.status()).toBe(200);
			const text = await res.text();
			expect(() => {
				JSON.parse(text);
			}).not.toThrow();
		} else {
			expect(await finalStatusOf(request, "/manifest.webmanifest")).toBe(404);
			test.info().annotations.push({ type: "finding", description: "no web app manifest" });
		}
	});
});
