import { afterEach, describe, expect, it, vi } from "vite-plus/test";

import { GET as answer } from "../../src/pages/sitemap.xml";
import { postOf, pretendInkstone } from "../support/inkstone";

const context = { url: new URL("https://site.test/sitemap.xml") } as Parameters<typeof answer>[0];

afterEach(() => {
	vi.unstubAllGlobals();
});

const sitemap = async () => {
	const response = await answer(context);
	return response.text();
};

describe("sitemap.xml", () => {
	it("has every page there is to find, and nothing that asks to be left out", async () => {
		pretendInkstone({
			blog: [
				postOf("a"),
				postOf("hidden", { noindex: true }),
				postOf("elsewhere", { canonical: "https://other.test/a" }),
				postOf("unlisted", { visibility: "unlisted" }),
				postOf("about", { visibility: "page" }),
				postOf("notes", { visibility: "page" }),
			],
			docs: [postOf("d", { texts: { zh: "文档" } })],
		});
		const xml = await sitemap();
		const paths = [...xml.matchAll(/<loc>https:\/\/site\.test(.*?)<\/loc>/gu)].map((m) => m[1]);
		const lists = new Set(["/", "/zh"]);
		expect(
			paths.filter((path) => path.split("/").length > 2 && !lists.has(path)).toSorted(),
		).toStrictEqual([
			"/pages/about",
			"/posts/a",
			"/zh/archive",
			"/zh/docs",
			"/zh/docs/d",
			"/zh/notes",
			"/zh/posts",
			"/zh/series",
		]);
	});

	it("says when each was last changed, and names both languages in both", async () => {
		pretendInkstone({ blog: [postOf("a", { texts: { en: "A", zh: "甲" } })], docs: [] });
		const xml = await sitemap();
		expect(xml.match(/<lastmod>2026-05-02T09:00:00\.000Z<\/lastmod>/gu)).toHaveLength(2);
		expect(xml.match(/hreflang="zh" href="https:\/\/site\.test\/zh\/posts\/a"/gu)).toHaveLength(2);
		expect(xml.match(/hreflang="x-default" href="https:\/\/site\.test\/posts\/a"/gu)).toHaveLength(
			2,
		);
	});

	it("escapes what a slug may hold", async () => {
		pretendInkstone({ blog: [postOf("a&b")], docs: [] });
		await expect(sitemap()).resolves.toContain("/posts/a%26b<");
	});
});
