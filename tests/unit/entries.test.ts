import { describe, expect, it } from "vite-plus/test";

import { entriesIn, inOrder, pagesIn, read, readingTime } from "../../src/inkstone/entries";
import { postOf } from "../support/inkstone";

describe("an entry in one language", () => {
	it("is what Inkstone says, with dates that are dates", () => {
		const post = postOf("a", {
			texts: {
				en: { title: "One", excerpt: "Short", seo: { description: "For robots" } },
				zh: "一",
			},
			tags: [{ slug: "tools", name: "Tools", names: { zh: "工具" } }],
			fields: { series: " Just Enough ", category: "" },
			shareImage: "https://ink.test/media/a.webp",
			shareImageAlt: "A desk",
		});
		expect(read(post, "en")).toMatchObject({
			title: "One",
			excerpt: "Short",
			description: "For robots",
			publishedAt: new Date("2026-05-01T09:00:00Z"),
			cover: { src: "https://ink.test/media/a.webp", alt: "A desk" },
			tags: [{ slug: "tools", label: "Tools" }],
			series: "Just Enough",
			category: undefined,
			isTranslated: true,
		});
		expect(read(post, "zh")).toMatchObject({ title: "一", tags: [{ label: "工具" }] });
	});

	it("is nothing in a language it was not written in", () => {
		expect(read(postOf("a"), "zh")).toBeUndefined();
		expect(read(postOf("a"), "en")?.isTranslated).toBe(false);
	});

	it("knows Chinese by any of its codes, and does not take one language for another", () => {
		expect(read(postOf("a", { texts: { "zh-Hans": "一" } }), "zh")?.title).toBe("一");
		expect(read(postOf("a", { texts: { enm: "Olde" } }), "en")).toBeUndefined();
	});

	it.each([
		["of only spaces", { series: "  " }],
		["that is no word", { series: 3 }],
		["that Inkstone has not kept", undefined],
	])("is in no series for a field %s", (_, fields) => {
		const post = { ...postOf("a"), fields } as Parameters<typeof read>[0];
		expect(read(post, "en")).toMatchObject({ slug: "a", series: undefined });
	});

	it("has no cover without a picture", () => {
		expect(read(postOf("a"), "en")?.cover).toBeUndefined();
	});

	it("has another title for search engines where it was given one", () => {
		const post = postOf("a", {
			texts: { en: { title: "A", seo: { title: "All about A" } }, zh: "甲" },
		});
		expect(read(post, "en")).toMatchObject({ title: "A", seoTitle: "All about A" });
		expect(read(post, "zh")).toMatchObject({ title: "甲", seoTitle: "甲" });
	});

	it("is there as Markdown only where agents may have that", () => {
		expect(read(postOf("a"), "en")?.hasMarkdown).toBe(false);
		expect(read(postOf("a", { texts: { en: { clean: "" } } }), "en")?.hasMarkdown).toBe(true);
	});

	describe("the words under its cover", () => {
		const shareImage = "https://ink.test/a.webp";
		const by = { name: "Ada", url: "https://example.com/ada" };
		const under = (more: Parameters<typeof postOf>[1]) =>
			read(postOf("a", { shareImage, ...more }), "en")?.coverWords;

		it("are what the writer says, and whose picture it is", () => {
			expect(under({ shareImageCaptionHtml: "A <em>desk</em>", shareImageBy: by })).toStrictEqual({
				html: "A <em>desk</em>",
				by,
			});
			expect(under({ shareImageBy: by })).toStrictEqual({ html: "", by });
		});

		it("are not taken for HTML where Inkstone gives them as they were typed", () => {
			expect(under({ shareImageCaption: "a < b" })).toStrictEqual({
				html: "a &lt; b",
				by: undefined,
			});
		});

		it("are none where nothing is said, by somebody without a name, or without a picture", () => {
			expect(under({})).toBeUndefined();
			expect(under({ shareImageBy: { name: "", url: by.url } })).toBeUndefined();
			expect(under({ shareImage: "", shareImageCaption: "A", shareImageBy: by })).toBeUndefined();
		});
	});

	it("keeps search engines out when somebody said so, or when it is in no list", () => {
		expect(read(postOf("a"), "en")?.noindex).toBe(false);
		expect(read(postOf("a", { noindex: true }), "en")?.noindex).toBe(true);
		expect(read(postOf("a", { visibility: "unlisted" }), "en")?.noindex).toBe(true);
	});
});

describe("lists", () => {
	const posts = [
		postOf("post"),
		postOf("about", { visibility: "page" }),
		postOf("secret", { visibility: "unlisted" }),
		postOf("chinese", { texts: { zh: "中文" } }),
	];

	it("have what is public, in the language of the page", () => {
		expect(entriesIn(posts, "en").map(({ slug }) => slug)).toStrictEqual(["post"]);
		expect(entriesIn(posts, "zh").map(({ slug }) => slug)).toStrictEqual(["chinese"]);
		expect(pagesIn(posts, "en").map(({ slug }) => slug)).toStrictEqual(["about"]);
	});

	it("can be read from the beginning, those of one moment by their slug", () => {
		const entries = entriesIn(
			[
				postOf("c", { publishedAt: "2026-03-01" }),
				postOf("b", { publishedAt: "2026-01-01" }),
				postOf("a", { publishedAt: "2026-01-01" }),
			],
			"en",
		);
		expect(inOrder(entries).map(({ slug }) => slug)).toStrictEqual(["a", "b", "c"]);
		expect(entries[0]?.slug, "the list itself stays as it was").toBe("c");
	});
});

describe("readingTime", () => {
	it.each([
		[0, "en", 1],
		[200, "en", 1],
		[201, "en", 2],
		[1000, "en", 5],
		[500, "zh", 1],
		[501, "zh", 2],
	] as const)("%i words in %s take %i min", (words, locale, minutes) => {
		expect(readingTime({ words }, locale)).toBe(minutes);
	});
});
