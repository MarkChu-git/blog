import { afterEach, describe, expect, it, vi } from "vite-plus/test";

import { introPath } from "../../src/inkstone/intros";
import { siteConfig } from "../../src/site.config";
import { homeSentence, pageIntro } from "../../src/utils/page-intro";
import { postOf, pretendInkstone } from "../support/inkstone";

const page = (slug: string, title: string, html: string, lang = "en") =>
	postOf(slug, { visibility: "page", texts: { [lang]: { title, html } } });

afterEach(() => {
	vi.unstubAllGlobals();
});

describe("pageIntro", () => {
	it("says what the page in Inkstone says, in one paragraph", async () => {
		pretendInkstone({ blog: [page("notes", "Small things", "<p>One.</p><p>Two\n\nlines.</p>")] });
		await expect(pageIntro("notes", "en")).resolves.toStrictEqual({
			title: "Small things",
			description: "One. Two lines.",
			meta: "One. Two lines.",
			releases: ["release-of-notes"],
		});
	});

	it("shows no introduction when the page has none, and still tells search engines what it is", async () => {
		pretendInkstone({ blog: [page("series", "Everything", "")] });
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
	] as const)("has words of its own for %s in %s", async (name, locale, title) => {
		pretendInkstone({ blog: [] });
		const intro = await pageIntro(name, locale);
		expect(intro).toMatchObject({ title, releases: [] });
		expect(intro.meta).not.toBe("");
		// Only the list of posts goes without an introduction.
		expect(Boolean(intro.description)).toBe(name !== "posts");
	});

	it("does not show the words of the other language, or a post that has the name", async () => {
		pretendInkstone({ blog: [page("series", "English title", "<p>English words.</p>")] });
		await expect(pageIntro("series", "zh")).resolves.toMatchObject({
			title: "专题",
			description: "有些话题一篇写不完。同一个主题的文章收在一起，每个专题自成一页。",
		});
		pretendInkstone({ blog: [postOf("notes", { texts: { en: "A post" } })] });
		await expect(pageIntro("notes", "en")).resolves.toMatchObject({ title: "Notes" });
	});
});

describe("homeSentence", () => {
	it("is the text of the page called home, or the one that comes with the site", async () => {
		pretendInkstone({ blog: [] });
		await expect(homeSentence("zh")).resolves.toStrictEqual({
			text: siteConfig.tagline.zh,
			releases: [],
		});
		pretendInkstone({ blog: [page("home", "首页", "<p>一句话</p>", "zh")] });
		await expect(homeSentence("zh")).resolves.toStrictEqual({
			text: "一句话",
			releases: ["release-of-home"],
		});
	});
});

describe("introPath", () => {
	it("leads from such a page to the one that shows it", () => {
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
