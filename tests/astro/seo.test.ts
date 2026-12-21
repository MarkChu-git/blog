import { createPublicPageContext } from "emdash/page";
import { getSeoMeta } from "emdash/seo";
import { describe, expect, it } from "vite-plus/test";

import { allEntries } from "../schema/support/seed";

const SITE_URL = "https://example.com";

/** The options posts/[slug].astro passes, for a given slug. */
const forPost = (slug: string, siteTitle = "Field Notes", defaultOgImage?: string) => ({
	siteTitle,
	siteUrl: SITE_URL,
	path: `/posts/${slug}`,
	defaultOgImage,
});

describe("getSeoMeta as the post page uses it", () => {
	it("builds `Title | Site` and a path-based canonical", () => {
		const meta = getSeoMeta({ data: { title: "Hello", excerpt: "World" } }, forPost("hello"));
		expect(meta.title).toBe("Hello | Field Notes");
		expect(meta.ogTitle).toBe("Hello");
		expect(meta.canonical).toBe("https://example.com/posts/hello");
		expect(meta.description).toBe("World");
		expect(meta.ogDescription).toBe("World");
	});

	it("lets an editor-set SEO title and description win over the entry", () => {
		const meta = getSeoMeta(
			{
				data: {
					title: "Entry",
					excerpt: "Entry excerpt",
					seo: {
						title: "Panel title",
						description: "Panel desc",
						image: null,
						canonical: null,
						noIndex: false,
					},
				},
			},
			forPost("x"),
		);
		expect(meta.title).toBe("Panel title | Field Notes");
		expect(meta.description).toBe("Panel desc");
	});

	it("falls back to the featured image URL the page computes", () => {
		const meta = getSeoMeta(
			{ data: { title: "T" } },
			forPost("t", "Field Notes", "https://images.example/cover.jpg"),
		);
		expect(meta.ogImage).toBe("https://images.example/cover.jpg");
	});

	it("has no og:image when there is neither a panel image nor a featured image", () => {
		expect(getSeoMeta({ data: { title: "T" } }, forPost("t")).ogImage).toBeNull();
	});

	it("emits noindex only when the SEO panel asks for it", () => {
		const indexed = getSeoMeta({ data: { title: "T" } }, forPost("t"));
		const hidden = getSeoMeta(
			{
				data: {
					title: "T",
					seo: { title: null, description: null, image: null, canonical: null, noIndex: true },
				},
			},
			forPost("t"),
		);
		expect(indexed.robots).toBeNull();
		expect(hidden.robots).toBe("noindex, nofollow");
	});

	it("keeps a panel canonical instead of the path-derived one", () => {
		const meta = getSeoMeta(
			{
				data: {
					title: "T",
					seo: {
						title: null,
						description: null,
						image: null,
						canonical: "https://elsewhere.example/t",
						noIndex: false,
					},
				},
			},
			forPost("t"),
		);
		expect(meta.canonical).toBe("https://elsewhere.example/t");
	});

	it("tolerates a trailing slash on the site URL", () => {
		const meta = getSeoMeta(
			{ data: { title: "T" } },
			{ ...forPost("t"), siteUrl: "https://example.com/" },
		);
		expect(meta.canonical).toBe("https://example.com/posts/t");
	});

	it("returns an empty title rather than throwing for an untitled entry", () => {
		const meta = getSeoMeta({ data: {} }, forPost("x"));
		expect(meta.title).toBe("");
		expect(meta.description).toBeNull();
	});
});

describe("getSeoMeta over the seeded posts", () => {
	const posts = allEntries()
		.filter((e) => e.collection === "posts" && e.entry.status === "published")
		.map((e) => e.entry);

	it("has published posts to check", () => {
		expect(posts.length).toBeGreaterThanOrEqual(8);
	});

	it.each(posts.map((p) => [p.slug ?? p.id, p] as const))("%s", (slug, post) => {
		const meta = getSeoMeta(
			{ data: { title: post.data.title, excerpt: post.data.excerpt } },
			forPost(slug),
		);
		expect(meta.title).toBe(`${String(post.data.title)} | Field Notes`);
		expect(meta.canonical).toBe(`${SITE_URL}/posts/${slug}`);
		expect(meta.description).toBe(post.data.excerpt);
		expect(meta.robots).toBeNull();
	});
});

describe("createPublicPageContext as Base.astro uses it", () => {
	const astro = { url: new URL("https://example.com/posts/hello?utm=1"), currentLocale: undefined };

	it("derives url and path from the Astro request", () => {
		const ctx = createPublicPageContext({ Astro: astro, kind: "custom", title: "T" });
		expect(ctx.url).toBe("https://example.com/posts/hello?utm=1");
		expect(ctx.path).toBe("/posts/hello");
		expect(ctx.locale).toBeNull();
	});

	it("marks content pages as articles and other pages as websites", () => {
		const content = createPublicPageContext({
			Astro: astro,
			kind: "content",
			content: { collection: "posts", id: "01H", slug: "hello" },
		});
		const custom = createPublicPageContext({ Astro: astro, kind: "custom" });
		expect(content.pageType).toBe("article");
		expect(custom.pageType).toBe("website");
	});

	it("carries the content reference with a null slug when none is given", () => {
		const ctx = createPublicPageContext({
			Astro: astro,
			kind: "content",
			content: { collection: "pages", id: "01J" },
		});
		expect(ctx.content).toStrictEqual({ collection: "pages", id: "01J", slug: null });
	});

	it("normalises omitted optional fields to null", () => {
		const ctx = createPublicPageContext({ Astro: astro, kind: "custom" });
		expect(ctx.title).toBeNull();
		expect(ctx.description).toBeNull();
		expect(ctx.canonical).toBeNull();
		expect(ctx.image).toBeNull();
	});

	it("passes SEO overrides and article times through untouched", () => {
		const ctx = createPublicPageContext({
			Astro: astro,
			kind: "content",
			seo: { ogImage: "https://img.example/a.png", robots: "noindex, nofollow" },
			articleMeta: {
				publishedTime: "2026-01-01T00:00:00.000Z",
				modifiedTime: null,
				author: undefined,
			},
			siteName: "Field Notes",
		});
		expect(ctx.seo).toStrictEqual({
			ogImage: "https://img.example/a.png",
			robots: "noindex, nofollow",
		});
		expect(ctx.articleMeta?.publishedTime).toBe("2026-01-01T00:00:00.000Z");
		expect(ctx.siteName).toBe("Field Notes");
	});

	it("accepts an explicit URL string outside .astro files", () => {
		const ctx = createPublicPageContext({ url: "https://example.com/rss.xml", kind: "custom" });
		expect(ctx.path).toBe("/rss.xml");
	});
});
