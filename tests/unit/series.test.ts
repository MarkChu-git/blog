import { beforeEach, describe, expect, it, vi } from "vite-plus/test";

const mocks = vi.hoisted(() => ({
	getTaxonomyTerms: vi.fn<(...args: unknown[]) => Promise<unknown>>(),
	getEmDashCollection: vi.fn<(...args: unknown[]) => Promise<unknown>>(),
}));
vi.mock(import("emdash"), () => mocks as never);

import { allSeries, inOrder, seriesCard } from "../../src/utils/series";

const term = (slug: string, locale = "en", description?: string) => ({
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
const ids = (posts: { id: string }[]) => posts.map((p) => p.id);

beforeEach(() => {
	mocks.getTaxonomyTerms.mockReset().mockResolvedValue([]);
	mocks.getEmDashCollection
		.mockReset()
		.mockResolvedValue({ entries: [], cacheHint: { tags: ["posts"] } });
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
		mocks.getEmDashCollection.mockResolvedValue({
			entries: [post("c", 3, "one"), post("b", 2, "two", "one"), post("a", 1, "one")],
			cacheHint: { tags: ["posts"] },
		});
		const { series, cacheHint } = await allSeries("en");
		expect(series.map((s) => [s.term.slug, ids(s.posts)])).toStrictEqual([
			["two", ["b"]],
			["one", ["a", "b", "c"]],
		]);
		expect(cacheHint).toStrictEqual({ tags: ["posts"] });
		expect(mocks.getEmDashCollection).toHaveBeenCalledExactlyOnceWith("posts", {
			locale: "en",
			where: { series: ["two", "one", "empty"] },
		});
	});

	it("leaves out a series that is not translated", async () => {
		mocks.getTaxonomyTerms.mockResolvedValue([term("one", "en"), term("two", "zh")]);
		mocks.getEmDashCollection.mockResolvedValue({
			entries: [post("b", 1, "one", "two")],
			cacheHint: {},
		});
		const { series } = await allSeries("zh");
		expect(series.map((s) => s.term.slug)).toStrictEqual(["two"]);
	});

	it("asks for no posts when there is no series", async () => {
		await expect(allSeries("en")).resolves.toStrictEqual({ series: [], cacheHint: {} });
		expect(mocks.getEmDashCollection).not.toHaveBeenCalled();
	});
});

describe("seriesCard", () => {
	it("has the addresses of its language", () => {
		const series = { term: term("one", "zh", "About it"), posts: [post("a", 1, "one")] };
		expect(seriesCard("zh", series as never)).toStrictEqual({
			title: "ONE",
			href: "/zh/series/one",
			description: "About it",
			parts: [{ title: "Title a", href: "/zh/posts/a" }],
		});
	});
});
