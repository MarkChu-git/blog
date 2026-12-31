import { describe, expect, it } from "vite-plus/test";

import Head from "../../src/layouts/Head.astro";
import { renderDom } from "./support/render";

const page = {
	title: "Hello",
	siteTitle: "Field Notes",
	description: "World",
	card: { src: "https://site.test/og/posts/a.jpg?v=1", alt: "Hello" },
	canonical: "https://site.test/posts/a",
	isIndexable: true,
	releases: ["r1", "r2"],
};
const article = {
	publishedAt: new Date("2026-01-01T00:00:00Z"),
	updatedAt: new Date("2026-02-01T00:00:00Z"),
};

async function show(more: Partial<Parameters<typeof renderDom>[1] & object> | object = {}) {
	const { root } = await renderDom(Head, { props: { ...page, ...more } });
	return {
		root,
		meta: (name: string) =>
			root.querySelector(`meta[name="${name}"], meta[property="${name}"]`)?.getAttribute("content"),
		data: () => {
			const script = root.querySelector('script[type="application/ld+json"]')?.textContent;
			return script ? (JSON.parse(script) as Record<string, unknown>) : undefined;
		},
	};
}

const authorOf = async (authors: { name: string; url: string }[]) => {
	const { data } = await show({ article: { ...article, authors } });
	return data()?.author;
};

const markdownOf = async (more: object) => {
	const { root } = await show(more);
	return root.querySelector('link[type="text/markdown"]')?.getAttribute("href");
};

describe("what a page says of itself", () => {
	it("is its title, its sentence and its card", async () => {
		const { root, meta } = await show();
		expect(meta("description")).toBe("World");
		expect(meta("og:title")).toBe("Hello");
		expect(meta("og:image")).toBe(page.card.src);
		expect(meta("twitter:card")).toBe("summary_large_image");
		expect(meta("og:type")).toBe("website");
		expect(meta("og:url")).toBe(page.canonical);
		expect(root.querySelector("link[rel=canonical]")?.getAttribute("href")).toBe(page.canonical);
		expect(meta("robots")).toBeUndefined();
	});

	it("is an article with its dates", async () => {
		const { meta, data } = await show({ article });
		expect(meta("og:type")).toBe("article");
		expect(meta("article:published_time")).toBe("2026-01-01T00:00:00.000Z");
		expect(meta("article:modified_time")).toBe("2026-02-01T00:00:00.000Z");
		expect(data()).toMatchObject({
			"@type": "BlogPosting",
			headline: "Hello",
			datePublished: "2026-01-01T00:00:00.000Z",
		});
	});

	it("says who wrote it, and where they are found if they say so", async () => {
		const url = "https://example.com/";
		await expect(
			authorOf([
				{ name: "Ada", url },
				{ name: "Bo", url: "" },
				{ name: "", url },
			]),
		).resolves.toStrictEqual([
			{ "@type": "Person", name: "Ada", url },
			{ "@type": "Person", name: "Bo" },
		]);
		await expect(authorOf([])).resolves.toBeUndefined();
	});

	it("tells agents where it is as Markdown, if it is", async () => {
		const markdown = `${page.canonical}.md`;
		await expect(markdownOf({ markdown })).resolves.toBe(markdown);
		await expect(markdownOf({})).resolves.toBeUndefined();
	});

	it("keeps search engines away when it should, and then names no address", async () => {
		const { root, meta, data } = await show({ article, isIndexable: false, canonical: undefined });
		expect(meta("robots")).toBe("noindex");
		expect(root.querySelector("link[rel=canonical]")).toBeNull();
		expect(data()).toBeUndefined();
	});

	it("names each language, and English for everybody else", async () => {
		const { root } = await show({ alternates: { en: "https://a.test/", zh: "https://a.test/zh" } });
		const links = [...root.querySelectorAll("link[rel=alternate]")];
		expect(links.map((l) => [l.getAttribute("hreflang"), l.getAttribute("href")])).toStrictEqual([
			["en", "https://a.test/"],
			["zh", "https://a.test/zh"],
			["x-default", "https://a.test/"],
		]);
	});

	it("tells Inkstone every version that is on the page", async () => {
		const { root } = await show();
		const releases = [...root.querySelectorAll('meta[name="inkstone-release"]')];
		expect(releases.map((m) => m.getAttribute("content"))).toStrictEqual(["r1", "r2"]);
	});

	it("does not let a title end the script or the attribute it is in", async () => {
		const title = '</script><script>alert(1)</script>"><img src=x>';
		const { root, meta, data } = await show({ article, title });
		expect(root.querySelectorAll("script")).toHaveLength(1);
		expect(root.querySelector("img")).toBeNull();
		expect(meta("og:title")).toBe(title);
		expect(data()?.headline).toBe(title);
	});
});
