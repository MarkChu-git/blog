import { beforeEach, describe, expect, it, vi } from "vite-plus/test";

const mocks = vi.hoisted(() => ({
	getEmDashEntry: vi.fn<(...args: unknown[]) => Promise<unknown>>(),
	extractPlainText: (blocks: { text: string }[]) => blocks.map((b) => b.text).join("\n"),
}));
vi.mock(import("emdash"), () => mocks as never);

import { homeSentence, introPath, pageIntro } from "../../src/utils/page-intro";

const titleEditProps = { "data-edit": "title" };
const found = (title: string, texts: string[], fallbackLocale?: string) => ({
	entry: {
		data: { title, content: texts.map((text) => ({ text })) },
		edit: { title: titleEditProps },
	},
	fallbackLocale,
	cacheHint: { tags: ["a"] },
});

beforeEach(() => {
	mocks.getEmDashEntry
		.mockReset()
		.mockResolvedValue({ entry: null, cacheHint: { tags: ["none"] } });
});

describe("pageIntro", () => {
	it("says what the entry of Pages says, in one paragraph", async () => {
		mocks.getEmDashEntry.mockResolvedValue(found("Small things", [" One. ", "Two\n\nlines."]));
		await expect(pageIntro("notes", "en")).resolves.toStrictEqual({
			title: "Small things",
			description: "One. Two lines.",
			meta: "One. Two lines.",
			titleEditProps,
			cacheHint: { tags: ["a"] },
		});
		expect(mocks.getEmDashEntry).toHaveBeenCalledWith("pages", "notes", { locale: "en" });
	});

	it("shows no introduction when the entry has none, and still tells search engines what it is", async () => {
		mocks.getEmDashEntry.mockResolvedValue(found("Everything", []));
		const intro = await pageIntro("series", "en");
		expect(intro).toMatchObject({ title: "Everything", description: "" });
		expect(intro.meta).not.toBe("");
	});

	it.each([
		["posts", "en", "Writing"],
		["posts", "zh", "文章"],
		["notes", "en", "Notes"],
		["notes", "zh", "随想"],
		["series", "en", "Series"],
		["series", "zh", "专题"],
		["docs", "en", "Docs"],
		["docs", "zh", "文档"],
	] as const)("has words of its own for %s in %s", async (page, locale, title) => {
		const intro = await pageIntro(page, locale);
		expect(intro).toMatchObject({
			title,
			titleEditProps: undefined,
			cacheHint: { tags: ["none"] },
		});
		expect(intro.meta).not.toBe("");
		// Only the list of posts goes without an introduction.
		expect(Boolean(intro.description)).toBe(page !== "posts");
	});

	it("does not show the words of the other language", async () => {
		mocks.getEmDashEntry.mockResolvedValue(found("English title", ["English words."], "en"));
		await expect(pageIntro("series", "zh")).resolves.toMatchObject({
			title: "专题",
			description: "有些话题一篇写不完。同一个主题的文章收在一起，每个专题自成一页。",
		});
	});
});

describe("homeSentence", () => {
	it("is the text of the entry called home, or nothing", async () => {
		await expect(homeSentence("zh")).resolves.toStrictEqual({
			text: "",
			cacheHint: { tags: ["none"] },
		});
		mocks.getEmDashEntry.mockResolvedValue(found("首页", ["一句话"]));
		await expect(homeSentence("zh")).resolves.toStrictEqual({
			text: "一句话",
			cacheHint: { tags: ["a"] },
		});
		expect(mocks.getEmDashEntry).toHaveBeenLastCalledWith("pages", "home", { locale: "zh" });
	});
});

describe("introPath", () => {
	it("leads from the entry to the page that shows it", () => {
		expect(introPath("en", "notes")).toBe("/notes");
		expect(introPath("zh", "series")).toBe("/zh/series");
		expect(introPath("en", "home")).toBe("/");
		expect(introPath("zh", "home")).toBe("/zh");
	});

	it("knows nothing of ordinary pages", () => {
		expect(introPath("en", "about")).toBeUndefined();
		expect(introPath("en", "toString")).toBeUndefined();
	});
});
