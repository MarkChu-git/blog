import { beforeEach, describe, expect, it, vi } from "vite-plus/test";

const mocks = vi.hoisted(() => ({
	getEmDashCollection: vi.fn<(name: string, options: unknown) => Promise<unknown>>(),
}));
vi.mock(
	import("emdash"),
	async (original) => ({ ...((await original()) as object), ...mocks }) as never,
);

import { searchChinese } from "../../src/utils/chinese-search";

const block = (text: string) => ({ _type: "block", children: [{ _type: "span", text }] });

const find = (query: string) => searchChinese(query, { collections: ["posts"] });
const titles = async (query: string) => {
	const hits = await find(query);
	return hits.map((h) => h.title);
};

describe("searchChinese", () => {
	beforeEach(() => {
		mocks.getEmDashCollection.mockReset();
	});

	it("asks nothing for an empty query", async () => {
		await expect(searchChinese("")).resolves.toStrictEqual([]);
		expect(mocks.getEmDashCollection).not.toHaveBeenCalled();
	});

	it("looks through the Chinese entries and links to their pages", async () => {
		mocks.getEmDashCollection.mockImplementation((name) =>
			Promise.resolve({
				entries:
					name === "posts"
						? [
								{
									data: {
										id: "1",
										slug: "a",
										title: "设计",
										excerpt: "摘要",
										content: [block("正文")],
									},
								},
							]
						: [],
			}),
		);
		await expect(searchChinese("正文")).resolves.toStrictEqual([
			{
				collection: "posts",
				slug: "a",
				title: "设计",
				url: "/zh/posts/a",
				snippet: "摘要 <mark>正文</mark>",
			},
		]);
		for (const [, options] of mocks.getEmDashCollection.mock.calls) {
			expect(options).toMatchObject({ locale: "zh" });
		}
	});

	it("respects the limit", async () => {
		mocks.getEmDashCollection.mockResolvedValue({
			entries: ["a", "b", "c"].map((slug) => ({
				data: { id: slug, slug, title: "设计", content: [] },
			})),
		});
		await expect(searchChinese("设计", { collections: ["posts"], limit: 2 })).resolves.toHaveLength(
			2,
		);
	});

	it("does not hide a failing database", async () => {
		mocks.getEmDashCollection.mockResolvedValue({ entries: [], error: new Error("down") });
		await expect(searchChinese("设计")).rejects.toThrow("down");
	});

	describe("what it finds", () => {
		beforeEach(() => {
			mocks.getEmDashCollection.mockResolvedValue({
				entries: [
					["关于简单", "在限制中做设计，不是坏事。"],
					["在限制中做设计", "给设计师一张白纸。"],
					["Web 笔记", "用 CSS 写 <b>粗体</b> & 其他"],
					["长文", `${"草".repeat(50)}针${"草".repeat(100)}`],
				].map(([title, text]) => ({ data: { id: title, title, content: [block(text)] } })),
			});
		});

		it("finds words in the middle of a clause, titles first", async () => {
			await expect(titles("设计")).resolves.toStrictEqual(["在限制中做设计", "关于简单"]);
		});

		it("wants every word, wherever it is and whatever its case", async () => {
			await expect(titles("web css")).resolves.toStrictEqual(["Web 笔记"]);
			await expect(titles("限制 白纸")).resolves.toStrictEqual(["在限制中做设计"]);
			await expect(titles("设计 没有")).resolves.toStrictEqual([]);
		});

		it("does not guess: a word that is not there is not found", async () => {
			await expect(titles("设汁")).resolves.toStrictEqual([]);
			await expect(titles("!设计")).resolves.toStrictEqual([]);
			await expect(titles('"')).resolves.toStrictEqual([]);
		});

		it("marks the words and escapes the text around them", async () => {
			const [hit] = await find("粗体");
			expect(hit.snippet).toBe("用 CSS 写 &lt;b&gt;<mark>粗体</mark>&lt;/b&gt; &amp; 其他");
		});

		it("cuts a long text around the first match", async () => {
			const [hit] = await find("针");
			expect(hit.snippet).toBe(`…${"草".repeat(16)}<mark>针</mark>${"草".repeat(63)}…`);
		});

		it("marks each of several words once, overlapping or not", async () => {
			const [hit] = await find("限制 制中 坏事");
			expect(hit.snippet.replaceAll(/<\/?mark>/gu, "")).toBe("在限制中做设计，不是坏事。");
			expect(hit.snippet).toContain("<mark>坏事</mark>");
		});

		it("shows the beginning when only the title matches", async () => {
			const [hit] = await find("笔记");
			expect(hit.snippet).toMatch(/^用 CSS/u);
		});
	});
});
