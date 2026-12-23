import { beforeEach, describe, expect, it, vi } from "vite-plus/test";

const mocks = vi.hoisted(() => ({
	getTaxonomyTerms: vi.fn<(...args: unknown[]) => Promise<unknown>>(),
	getEmDashCollection: vi.fn<(...args: unknown[]) => Promise<unknown>>(),
}));
vi.mock(import("emdash"), () => mocks as never);
vi.mock(import("astro:assets"), () => ({}) as never);

import { partTitle } from "../../src/utils/part-title";
import { allSeries, inOrder, seriesCard, seriesCovers } from "../../src/utils/series";

const term = (slug: string, locale = "en", description?: string) => ({
	id: `term-${slug}-${locale}`,
	translationGroup: `group-${slug}`,
	slug,
	locale,
	description,
	label: slug.toUpperCase(),
});
const post = (id: string, day: number | null, ...series: string[]) => ({
	id,
	data: {
		id: `ulid-${id}`,
		slug: id,
		title: `Title ${id}`,
		publishedAt: day === null ? null : new Date(Date.UTC(2026, 0, day)),
		terms: { series: series.map((slug) => ({ slug })) },
	},
});
const cover = (src: string, ...series: string[]) => ({
	data: { featured_image: { src }, terms: { series: series.map((slug) => term(slug)) } },
});
/** What the database answers, by collection and language. */
const answer = (answers: Record<string, unknown[]>) => {
	mocks.getEmDashCollection.mockImplementation((name, options) =>
		Promise.resolve({
			entries:
				answers[`${name as string}/${(options as { locale: string }).locale}`] ??
				answers[name as string] ??
				[],
			cacheHint: { tags: [name] },
		}),
	);
};
const ids = (posts: { id: string }[]) => posts.map((p) => p.id);

beforeEach(() => {
	mocks.getTaxonomyTerms.mockReset().mockResolvedValue([]);
	mocks.getEmDashCollection.mockReset();
	answer({});
});

describe("inOrder", () => {
	it("puts the oldest first, then goes by the slug, and leaves its input alone", () => {
		const posts = [post("c", 2), post("b", 1), post("a", 2), post("d", null)];
		expect(ids(inOrder(posts))).toStrictEqual(["d", "b", "a", "c"]);
		expect(ids(posts)).toStrictEqual(["c", "b", "a", "d"]);
	});
});

describe("allSeries", () => {
	it("gives every series its posts in reading order, in the order of the admin, in one query", async () => {
		mocks.getTaxonomyTerms.mockResolvedValue([term("two"), term("one"), term("empty")]);
		answer({ posts: [post("c", 3, "one"), post("b", 2, "two", "one"), post("a", 1, "one")] });
		const { series, cacheHints } = await allSeries("en");
		expect(series.map((s) => [s.term.slug, ids(s.posts)])).toStrictEqual([
			["two", ["b"]],
			["one", ["a", "b", "c"]],
		]);
		expect(cacheHints.flatMap(({ tags }) => tags)).toStrictEqual([
			"posts",
			"series_covers",
			"series_covers",
		]);
		const forPosts = mocks.getEmDashCollection.mock.calls.filter(([name]) => name === "posts");
		expect(forPosts).toStrictEqual([
			["posts", { locale: "en", where: { series: ["two", "one", "empty"] } }],
		]);
	});

	it("leaves out a series that is not translated", async () => {
		mocks.getTaxonomyTerms.mockResolvedValue([term("one", "en"), term("two", "zh")]);
		answer({ posts: [post("b", 1, "one", "two")] });
		const { series } = await allSeries("zh");
		expect(series.map((s) => s.term.slug)).toStrictEqual(["two"]);
	});

	it("asks for no posts when there is no series", async () => {
		await expect(allSeries("en")).resolves.toMatchObject({ series: [] });
		expect(mocks.getEmDashCollection).not.toHaveBeenCalledWith("posts", expect.anything());
	});

	it("gives a series the cover it was given in the admin", async () => {
		mocks.getTaxonomyTerms.mockResolvedValue([term("one"), term("two")]);
		answer({
			posts: [post("a", 1, "one", "two")],
			"series_covers/en": [cover("/two.jpg", "two")],
		});
		const { series } = await allSeries("en");
		expect(series.map((s) => s.cover)).toStrictEqual([undefined, { src: "/two.jpg" }]);
	});
});

describe("seriesCovers", () => {
	it("takes the cover of its own language first, then that of the other", async () => {
		answer({
			"series_covers/en": [cover("/en-one.jpg", "one"), cover("/en-two.jpg", "two")],
			"series_covers/zh": [cover("/zh-one.jpg", "one")],
		});
		const { coverOf } = await seriesCovers("zh");
		expect(["one", "two", "three"].map((slug) => coverOf(term(slug, "zh") as never))).toStrictEqual(
			[{ src: "/zh-one.jpg" }, { src: "/en-two.jpg" }, undefined],
		);
	});
});

describe("partTitle", () => {
	it.each([
		["EmDash from Scratch", "EmDash from Scratch, Part 1: Content Models", "Content Models"],
		["EmDash from Scratch", "emdash from scratch part 12 - The Edge", "The Edge"],
		["从零开始用 EmDash", "从零开始用 EmDash（1）：内容模型", "内容模型"],
		["做菜", "做菜，第一篇：刀", "刀"],
		["Tools", "Tools: Knives", "Knives"],
		["Tools", "Tools: 3 of them", "3 of them"],
	])("in the series %s, %s is %s", (series, title, short) => {
		expect(partTitle(series, title)).toBe(short);
	});

	it.each([
		["Just Enough", "The Case for Static"],
		["Tools", "Toolsmiths"],
		["Tools", "Tools for writing"],
		["Tools", "Tools"],
		["Tools", "Tools, Part 2"],
		["工具", "工具箱"],
	])("in the series %s, %s stays as it is", (series, title) => {
		expect(partTitle(series, title)).toBe(title);
	});
});

describe("seriesCard", () => {
	it("has the addresses of its language, and titles without the name of the series", async () => {
		const first = post("a", 1, "one");
		first.data.title = "ONE, Part 1: Title a";
		const series = {
			term: term("one", "zh", "About it"),
			cover: { src: "/one.jpg", alt: "One" },
			posts: [first],
		};
		await expect(
			seriesCard("zh", series as never, new URL("https://example.com/zh")),
		).resolves.toStrictEqual({
			title: "ONE",
			href: "/zh/series/one",
			description: "About it",
			image: { src: "/one.jpg", alt: "One", width: undefined, height: undefined },
			parts: [{ title: "Title a", href: "/zh/posts/a" }],
		});
	});
});
