import { describe, expect, it } from "vite-plus/test";

import { LOCALES, localePath, otherLocale, splitLocale, toLocale } from "../../src/i18n/locale";
import { pageStrings } from "../../src/i18n/page";
import { shellStrings } from "../../src/i18n/shell";

describe("toLocale", () => {
	it.each([
		["en", "en"],
		["zh", "zh"],
		["zh-Hans", "zh"],
		["en-US", "en"],
		["zhx", "en"],
		["fr", "en"],
		["", "en"],
		[undefined, "en"],
		[null, "en"],
	] as const)("reads %j as %s", (value, locale) => {
		expect(toLocale(value)).toBe(locale);
	});

	it("knows the other language", () => {
		expect(LOCALES.map((l) => otherLocale(l))).toStrictEqual(["zh", "en"]);
	});
});

describe("localePath", () => {
	it.each([
		["/", "/zh"],
		["/posts", "/zh/posts"],
		["/?q=1", "/zh?q=1"],
		["/#top", "/zh#top"],
		["/search?q=a", "/zh/search?q=a"],
		["/zhou", "/zh/zhou"],
	])("puts %s at %s", (path, chinese) => {
		expect(localePath("zh", path)).toBe(chinese);
		expect(localePath("en", path)).toBe(path);
	});

	it.each([
		"/zh",
		"/zh/posts",
		"/_emdash/admin",
		"/_emdash",
		"https://example.com/",
		"//example.com",
		String.raw`/\example.com`,
		"#top",
		"mailto:a@example.com",
	])("leaves %s alone", (path) => {
		expect(localePath("zh", path)).toBe(path);
	});
});

describe("splitLocale", () => {
	it.each([
		["/", "en", "/"],
		["/posts/a", "en", "/posts/a"],
		["/zh", "zh", "/"],
		["/zh/", "zh", "/"],
		["/zh?q=1", "zh", "/?q=1"],
		["/zh/posts/a", "zh", "/posts/a"],
		["/zhou", "en", "/zhou"],
	] as const)("splits %s", (path, locale, rest) => {
		expect(splitLocale(path)).toStrictEqual({ locale, path: rest });
	});
});

/** The address of every string in a dictionary, functions included. */
function shape(value: unknown, at = ""): string[] {
	return typeof value === "object" && value !== null
		? Object.entries(value).flatMap(([key, child]) => shape(child, `${at}.${key}`))
		: [`${at}: ${typeof value}`];
}

/** Without the strings only one language needs. */
const own = (strings: string[]) =>
	strings.filter((s) => !/^\.(?:comments|empty)/u.test(s) && !s.endsWith("undefined"));

describe("the dictionaries", () => {
	it("say everything in both languages", () => {
		expect(shape(shellStrings.zh)).toStrictEqual(shape(shellStrings.en));
		expect(own(shape(pageStrings.zh))).toStrictEqual(own(shape(pageStrings.en)));
	});
});
