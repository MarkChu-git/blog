import { afterEach, describe, expect, it, test, vi } from "vite-plus/test";

import { search } from "../../src/features/search/search";
import { postOf, pretendInkstone } from "../support/inkstone";

const chinese = (slug: string, title: string, text: string) =>
	postOf(slug, { texts: { zh: { title, html: `<p>${text}</p>` } } });

afterEach(() => {
	vi.unstubAllGlobals();
});

const text = { title: "T", html: "<p>needle</p>" };
const one = (slug: string, more = {}) => postOf(slug, { texts: { en: text }, ...more });

describe("where it looks", () => {
	it("is everything published in the language: posts, pages, notes and docs", async () => {
		pretendInkstone({
			blog: [
				postOf("post", { texts: { en: text } }),
				postOf("about", { visibility: "page", texts: { en: text } }),
				postOf("secret", { visibility: "unlisted", texts: { en: text } }),
				postOf("intro", { texts: { zh: text } }),
				postOf("notes", { visibility: "page", texts: { en: text } }),
			],
			notes: [postOf("note", { texts: { en: text } })],
			docs: [postOf("doc", { texts: { en: text } })],
		});
		const hits = await search("needle", "en");
		expect(hits.map(({ url }) => url).toSorted()).toStrictEqual([
			"/docs/doc",
			"/notes#note",
			"/pages/about",
			"/posts/post",
		]);
		const own = await search("needle", "en", { only: "docs" });
		expect(own.map(({ url }) => url)).toStrictEqual(["/docs/doc"]);
	});

	it("asks nobody when there is nothing to look for", async () => {
		const asked = pretendInkstone({});
		await expect(search(' " ', "en")).resolves.toStrictEqual([]);
		expect(asked).toStrictEqual([]);
	});

	it("says of each what it is, and gives a note no title: that is only its name in Inkstone", async () => {
		pretendInkstone({
			blog: [one("post"), one("about", { visibility: "page" })],
			notes: [one("note")],
			docs: [one("doc")],
		});
		const hits = await search("needle", "en");
		expect(hits.map(({ collection, title }) => `${collection}: ${title}`).toSorted()).toStrictEqual(
			["docs: T", "notes: ", "pages: T", "posts: T"],
		);
	});

	it("is only the blog, and no page of it, when posts are asked for", async () => {
		const asked = pretendInkstone({
			blog: [
				postOf("post", { texts: { en: text } }),
				postOf("about", { visibility: "page", texts: { en: text } }),
			],
		});
		const hits = await search("needle", "en", { only: "posts" });
		expect(hits.map(({ url }) => url)).toStrictEqual(["/posts/post"]);
		expect(new Set(asked.map(({ space }) => space))).toStrictEqual(new Set(["blog"]));
	});

	it("respects the limit", async () => {
		pretendInkstone({
			blog: ["a", "b", "c"].map((slug) => postOf(slug, { texts: { en: text } })),
			notes: [],
			docs: [],
		});
		await expect(search("needle", "en", { limit: 2 })).resolves.toHaveLength(2);
	});

	it("does not hide that Inkstone is not there", async () => {
		vi.stubGlobal("fetch", () => Promise.resolve(new Response("", { status: 500 })));
		await expect(search("x", "en")).rejects.toThrow("500");
	});
});

const find = (query: string) => {
	pretendInkstone({
		blog: [
			chinese("simple", "关于简单", "在限制中做设计，不是坏事。"),
			chinese("limits", "在限制中做设计", "给设计师一张白纸。"),
			chinese("web", "Web 笔记", "用 CSS 写 &lt;b&gt;粗体&lt;/b&gt; &amp; 其他"),
			chinese("long", "长文", `${"草".repeat(50)}针${"草".repeat(100)}`),
		],
		notes: [],
		docs: [],
	});
	return search(query, "zh");
};

const say = (slug: string, words: string) =>
	postOf(slug, { texts: { en: { title: "T", html: `<p>${words}</p>` } } });

const titles = async (query: string) => {
	const hits = await find(query);
	return hits.map(({ title }) => title);
};

describe("what it finds", () => {
	it("is words in the middle of a clause, titles first", async () => {
		await expect(titles("设计")).resolves.toStrictEqual(["在限制中做设计", "关于简单"]);
	});

	it("is every word, wherever it is and whatever its case", async () => {
		await expect(titles("web css")).resolves.toStrictEqual(["Web 笔记"]);
		await expect(titles("限制 白纸")).resolves.toStrictEqual(["在限制中做设计"]);
		await expect(titles('限制"白纸')).resolves.toStrictEqual(["在限制中做设计"]);
		await expect(titles("设计 没有")).resolves.toStrictEqual([]);
	});

	it("is no guess: a word that is not there is not found", async () => {
		await expect(titles("设汁")).resolves.toStrictEqual([]);
		await expect(titles("!设计")).resolves.toStrictEqual([]);
		await expect(titles('"')).resolves.toStrictEqual([]);
	});

	it.each([
		["a|b", ["both"]],
		["zzz|bar", []],
		["foo|bar", []],
		["||", ["code"]],
		["bar|", []],
		["|", ["both", "code", "escaped"]],
		[String.raw`c\|d`, ["escaped"]],
		[String.raw`x\y`, ["path"]],
		[String.raw`end\ `, ["last"]],
		["^foo", []],
		["!bar", []],
	])("takes the signs of %j for what they are", async (query, slugs) => {
		pretendInkstone({
			blog: [
				say("both", "one a|b two"),
				say("bar", "only bar here"),
				say("foo", "only foo here"),
				say("code", "if (x || y)"),
				say("escaped", String.raw`grep c\|d`),
				say("path", String.raw`at x\y`),
				say("last", String.raw`the end\ of it`),
			],
		});
		const hits = await search(query, "en");
		const found = slugs.map((slug) => `/posts/${slug}`);
		expect(hits.map(({ url }) => url).toSorted()).toStrictEqual(found);
	});

	it("has the words marked and the text around them escaped", async () => {
		const [hit] = await find("粗体");
		expect(hit.snippet).toBe("用 CSS 写 &lt;b&gt;<mark>粗体</mark>&lt;/b&gt; &amp; 其他");
	});

	it("is cut out of a long text around the first match", async () => {
		const [hit] = await find("针");
		expect(hit.snippet).toBe(`…${"草".repeat(16)}<mark>针</mark>${"草".repeat(63)}…`);
	});

	it("has each of several words marked once, overlapping or not", async () => {
		const [hit] = await find("限制 制中 坏事");
		expect(hit.snippet.replaceAll(/<\/?mark>/gu, "")).toBe("在限制中做设计，不是坏事。");
		expect(hit.snippet).toContain("<mark>坏事</mark>");
	});

	it.each([
		["坏事 限制", "在<mark>限制</mark>中做设计，不是<mark>坏事</mark>。"],
		["限制中 限", "在<mark>限制中</mark>做设计，不是坏事。"],
		["限制中 中", "在<mark>限制中</mark>做设计，不是坏事。"],
		["限制 制中", "在<mark>限制</mark><mark>中</mark>做设计，不是坏事。"],
	])("has each letter once, in the order of the text, for %s", async (query, snippet) => {
		const hits = await find(query);
		expect(hits.find(({ url }) => url === "/zh/posts/simple")?.snippet).toBe(snippet);
	});

	it("shows the beginning when only the title matches", async () => {
		const [hit] = await find("笔记");
		expect(hit.snippet).toMatch(/^用 CSS/u);
	});
});

test("the words around it do not begin in the middle of one", async () => {
	const words = "An extraordinarily comfortable chair by the window";
	pretendInkstone({
		blog: [postOf("a", { texts: { en: { title: "A", html: `<p>${words}</p>` } } })],
		notes: [],
		docs: [],
	});
	const [hit] = await search("chair", "en");
	expect(hit.snippet).toMatch(/^…extraordinarily comfortable <mark>chair<\/mark>/u);
});

test("the excerpt is read before the text, as on the page", async () => {
	const found = { title: "A", excerpt: "On chairs.", html: "<p>Sit down.</p>" };
	pretendInkstone({ blog: [postOf("a", { texts: { en: found } })], notes: [], docs: [] });
	const [hit] = await search("sit", "en");
	expect(hit.snippet).toBe("On chairs. <mark>Sit</mark> down.");
});
