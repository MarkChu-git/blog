import { afterEach, describe, expect, it, vi } from "vite-plus/test";

import {
	entryPath,
	findEntry,
	findGroup,
	notePath,
	hasPages,
	notFound,
	otherEntry,
	otherGroup,
} from "../../src/inkstone/addresses";
import { read } from "../../src/inkstone/entries";
import { postOf, pretendInkstone } from "../support/inkstone";

const english = postOf("english", { former: ["was"] });
const both = postOf("both", {
	texts: { en: "Both", zh: "都有" },
	former: ["earlier"],
	tags: [{ slug: "t", name: "T" }],
	fields: { series: "s" },
});
const about = postOf("about", { visibility: "page" });

afterEach(() => {
	vi.unstubAllGlobals();
});

describe("addresses", () => {
	it("have the language in front, English aside, and are written as addresses are", () => {
		expect(entryPath("en", "posts", { slug: "a" })).toBe("/posts/a");
		expect(entryPath("zh", "docs", { slug: "a b/c" })).toBe("/zh/docs/a%20b%2Fc");
		expect(notePath("zh", { slug: "一" }, "?a=1")).toBe("/zh/notes?a=1#%E4%B8%80");
	});
});

const inEnglish = (post: typeof both) => {
	const entry = read(post, "en");
	if (!entry) {
		throw new Error("not in English");
	}
	return entry;
};

describe("the other language", () => {
	it("has the same entry, or the list it would be in", () => {
		expect(otherEntry("en", "posts", inEnglish(both))).toStrictEqual({
			href: "/zh/posts/both",
			isTranslation: true,
		});
		expect(otherEntry("en", "docs", inEnglish(english))).toStrictEqual({
			href: "/zh/docs",
			isTranslation: false,
		});
		expect(otherEntry("en", "pages", inEnglish(about))).toStrictEqual({
			href: "/zh",
			isTranslation: false,
		});
	});

	it("has the same tag or series as soon as something is in it", () => {
		expect(otherGroup("en", "tag", [both], "t")).toStrictEqual({
			href: "/zh/tag/t",
			isTranslation: true,
		});
		expect(otherGroup("en", "tag", [english], "t")).toMatchObject({
			href: "/zh/posts",
			isTranslation: false,
		});
		expect(otherGroup("en", "series", [], "s")).toMatchObject({ href: "/zh/series" });
	});
});

describe("what is at an address", () => {
	it.each([
		["posts", true],
		["pages", true],
		["docs", true],
		["notes", false],
		["toString", false],
		[undefined, false],
	])("%s has a page for each entry: %j", (name, isOne) => {
		expect(hasPages(name)).toBe(isOne);
	});

	it("is answered with 404 when there is nothing", () => {
		expect(notFound().status).toBe(404);
	});

	it.each([
		["posts", "both", "en", "both"],
		["posts", "both", "zh", "both"],
		["pages", "about", "en", "about"],
	] as const)("%s/%s in %s is that entry", async (collection, slug, locale, found) => {
		pretendInkstone({ blog: [both, about] });
		const answer = await findEntry(collection, slug, locale);
		expect(answer).toMatchObject({ entry: { slug: found } });
	});

	it("leads on for good from a slug it had before, in the same language", async () => {
		pretendInkstone({ blog: [both] });
		await expect(findEntry("posts", "earlier", "zh")).resolves.toStrictEqual({
			elsewhere: "/zh/posts/both",
			status: 301,
		});
	});

	it("leads to the original for now where there is no translation", async () => {
		pretendInkstone({ blog: [english] });
		for (const slug of ["english", "was"]) {
			await expect(findEntry("posts", slug, "zh"), slug).resolves.toStrictEqual({
				elsewhere: "/posts/english",
				status: 302,
			});
		}
	});

	it("is nothing for a page asked for as a post, and the other way round", async () => {
		pretendInkstone({ blog: [both, about] });
		await expect(findEntry("posts", "about", "en")).resolves.toBeNull();
		await expect(findEntry("pages", "both", "en")).resolves.toBeNull();
		await expect(findEntry("posts", undefined, "en")).resolves.toBeNull();
		await expect(findEntry("posts", "nothing", "en")).resolves.toBeNull();
	});

	it("is a tag or series, or its page in the other language", async () => {
		pretendInkstone({ blog: [postOf("a", { tags: [{ slug: "t", name: "T" }] })] });
		await expect(findGroup("tag", "t", "en")).resolves.toMatchObject({ group: { label: "T" } });
		await expect(findGroup("tag", "t", "zh")).resolves.toStrictEqual({ elsewhere: "/tag/t" });
		await expect(findGroup("tag", "x", "en")).resolves.toBeNull();
	});
});
