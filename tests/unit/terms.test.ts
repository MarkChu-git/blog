import { describe, expect, it } from "vite-plus/test";

import {
	describedBy,
	groupIn,
	groupsIn,
	ownPages,
	partTitle,
	slugOf,
} from "../../src/inkstone/terms";
import { postOf } from "../support/inkstone";

const inSeries = (slug: string, series: string, publishedAt = "2026-05-01") =>
	postOf(slug, { fields: { series }, publishedAt, texts: { en: slug, zh: slug } });

describe("slugOf", () => {
	it.each([
		["Just Enough", "just-enough"],
		["  C++ & Rust!  ", "c-rust"],
		["just-enough", "just-enough"],
		["恰到好处", "恰到好处"],
		["第 1 季：开始", "第-1-季-开始"],
		["***", ""],
	])("%j is %j", (name, slug) => {
		expect(slugOf(name)).toBe(slug);
	});
});

/** A page that is only there in Chinese. */
const chinese = (slug: string, title: string) =>
	postOf(slug, {
		visibility: "page",
		shareImage: `https://ink.test/${slug}.webp`,
		texts: { zh: { title, excerpt: "关于" } },
	});

describe("a series", () => {
	const page = postOf("just-enough", {
		visibility: "page",
		shareImage: "https://ink.test/a.webp",
		texts: { en: { title: "Just Enough", excerpt: "About enough." }, zh: "恰到好处" },
	});

	it.each(["just-enough", "Just Enough", "恰到好处", "just enough"])(
		"typed in as %j is that of its page",
		(name) => {
			const [group] = groupsIn([page, inSeries("a", name)], "series", "zh");
			expect(group).toMatchObject({
				slug: "just-enough",
				label: "恰到好处",
				cover: { src: "https://ink.test/a.webp" },
				release: "release-of-just-enough",
			});
		},
	);

	it("is one, however its parts name it", () => {
		const posts = [page, inSeries("a", "Just Enough"), inSeries("b", "恰到好处")];
		expect(groupsIn(posts, "series", "en")).toHaveLength(1);
		expect(groupIn(posts, "series", "just-enough", "en")?.description).toBe("About enough.");
	});

	it("is called what was typed in as long as it has no page", () => {
		const [group] = groupsIn([inSeries("a", "Small Tools")], "series", "en");
		expect(group).toMatchObject({ slug: "small-tools", label: "Small Tools" });
		expect(group?.description).toBeUndefined();
	});

	it("is read from its beginning, while a tag has the newest first", () => {
		const tags = [{ slug: "t", name: "T" }];
		const posts = [
			postOf("new", { fields: { series: "s" }, tags, publishedAt: "2026-02-01" }),
			postOf("old", { fields: { series: "s" }, tags, publishedAt: "2026-01-01" }),
		];
		const slugs = (kind: "series" | "tag", slug: string) =>
			groupIn(posts, kind, slug, "en")?.entries.map((entry) => entry.slug);
		expect(slugs("series", "s")).toStrictEqual(["old", "new"]);
		expect(slugs("tag", "t")).toStrictEqual(["new", "old"]);
	});

	it("is not there without a part in the language, or with only unlisted ones", () => {
		const english = postOf("a", { fields: { series: "s" } });
		expect(groupIn([english], "series", "s", "zh")).toBeUndefined();
		expect(groupsIn([{ ...english, visibility: "unlisted" }], "series", "en")).toStrictEqual([]);
	});

	it("is described by its own page, not by another one", () => {
		const posts = [
			postOf("about", { visibility: "page", shareImage: "https://ink.test/me.webp" }),
			page,
			inSeries("a", "just-enough"),
		];
		expect(groupsIn(posts, "series", "en")).toMatchObject([
			{ label: "Just Enough", release: "release-of-just-enough" },
		]);
		expect(groupsIn([posts[0] ?? page, inSeries("a", "s")], "series", "en")).toMatchObject([
			{ label: "s", cover: undefined, release: undefined },
		]);
	});

	it("has the name and the picture of its page in the other language until there is one", () => {
		const posts = [chinese("about", "关于我"), chinese("tools", "工具"), inSeries("a", "tools")];
		const [group] = groupsIn(posts, "series", "en");
		expect(group).toMatchObject({
			slug: "tools",
			label: "工具",
			cover: { src: "https://ink.test/tools.webp" },
		});
		// But not its words, which nobody here may be able to read.
		expect(group?.description).toBeUndefined();
	});

	it("has the picture of a page in one language alone, and its words for robots if no others", () => {
		const own = postOf("s", {
			visibility: "page",
			shareImage: "https://ink.test/s.webp",
			texts: { en: { title: "S", seo: { description: "For robots" } } },
		});
		expect(groupIn([own, inSeries("a", "s")], "series", "s", "en")).toMatchObject({
			cover: { src: "https://ink.test/s.webp" },
			description: "For robots",
		});
	});

	it("is the page with that slug sooner than one with that title, whichever comes first", () => {
		const other = postOf("other", { visibility: "page", texts: { en: "Tools" } });
		const tools = postOf("tools", { visibility: "page", texts: { en: "All my tools" } });
		for (const pages of [
			[other, tools],
			[tools, other],
		]) {
			expect(groupsIn([...pages, inSeries("a", "tools")], "series", "en")).toMatchObject([
				{ slug: "tools", label: "All my tools" },
			]);
		}
	});

	it("is the page of that title in this language sooner than one in the other", () => {
		const posts = [
			postOf("here", { visibility: "page", texts: { en: "Go" } }),
			postOf("there", { visibility: "page", texts: { zh: "Go" } }),
			inSeries("a", "Go"),
		];
		expect(groupsIn(posts, "series", "en")).toMatchObject([{ slug: "here", label: "Go" }]);
	});

	it("has nothing in it that is in none", () => {
		const posts = [inSeries("a", "s"), postOf("b")];
		const groups = groupsIn(posts, "series", "en");
		expect(groups.map(({ slug, entries }) => [slug, entries.length])).toStrictEqual([["s", 1]]);
	});

	it("never takes the introduction of a list for its page", () => {
		const intro = postOf("notes", { visibility: "page", texts: { en: "Everything I noted" } });
		const [group] = groupsIn(
			[intro, postOf("a", { fields: { category: "Notes" } })],
			"category",
			"en",
		);
		expect(group).toMatchObject({ slug: "notes", label: "Notes", release: undefined });
	});
});

const page = (slug: string) => postOf(slug, { visibility: "page" });

describe("pages of their own", () => {
	it("are those that introduce no list and describe no series", () => {
		const posts = [
			page("about"),
			page("docs"),
			page("s"),
			page("c"),
			inSeries("a", "s"),
			postOf("b", { fields: { category: "c" } }),
		];
		expect(ownPages(posts, "en").map(({ slug }) => slug)).toStrictEqual(["about"]);
		expect(describedBy(posts, "s", "en")).toBe("series");
		expect(describedBy(posts, "c", "en")).toBe("category");
		expect(describedBy(posts, "about", "en")).toBeUndefined();
	});
});

describe("partTitle", () => {
	it.each([
		["Inkstone from Scratch", "Inkstone from Scratch, Part 1: Content Models", "Content Models"],
		["Inkstone from Scratch", "inkstone from scratch part 12 - The Edge", "The Edge"],
		["从零开始用 Inkstone", "从零开始用 Inkstone（1）：内容模型", "内容模型"],
		["做菜", "做菜，第一篇：刀", "刀"],
		["Tools", "Tools: Knives", "Knives"],
		["Tools", "Tools: 3 of them", "3 of them"],
		["Tools", "Tools part2: Knives", "Knives"],
		["Tools", "Tools  Part 2: Knives", "Knives"],
		["Tools", "Tools - Part 2: Knives", "Knives"],
		["Tools", "Tools: Knives 2: Sharper", "Knives 2: Sharper"],
		["做菜", "做菜 第2部分：刀", "刀"],
	])("in the series %s, %s is %s", (series, title, short) => {
		expect(partTitle(series, title)).toBe(short);
	});

	it.each([
		["Just Enough", "The Case for Static"],
		["Tools", "Toolsmiths"],
		["Tools", "Tools for writing"],
		["Tools", "Tools part of a life"],
		["Tools", "Toolsmiths: a story"],
		["Tools", "Knife: a story"],
		["Tools", "Tools"],
		["Tools", "Tools, Part 2"],
		["工具", "工具箱"],
	])("in the series %s, %s stays as it is", (series, title) => {
		expect(partTitle(series, title)).toBe(title);
	});
});
