import { describe, expect, it } from "vite-plus/test";

import { cleanQuery, isQueryParseError, MAX_QUERY_LENGTH } from "../../src/utils/search-query";

describe("cleanQuery", () => {
	it("returns an empty string for a missing query", () => {
		expect(cleanQuery(null)).toBe("");
	});

	it("trims surrounding whitespace", () => {
		expect(cleanQuery("  astro  ")).toBe("astro");
	});

	it("replaces control characters, a NUL byte included, with spaces", () => {
		expect(cleanQuery(`a${String.fromCodePoint(0)}b`)).toBe("a b");
		expect(cleanQuery("a\tb\nc")).toBe("a b c");
	});

	it("leaves ordinary punctuation and non-Latin text alone", () => {
		expect(cleanQuery('"exact phrase" 中文 café')).toBe('"exact phrase" 中文 café');
	});

	it("caps the length", () => {
		expect(cleanQuery("x".repeat(MAX_QUERY_LENGTH * 3))).toHaveLength(MAX_QUERY_LENGTH);
	});
});

describe("isQueryParseError", () => {
	it.each([
		'fts5: syntax error near "*"',
		"SQLITE_ERROR: no such column: foo",
		"unterminated string",
		"malformed MATCH expression: [a AND]",
		'D1_ERROR: expected integer, got "x": SQLITE_ERROR',
		"SQLITE_ERROR: unknown special query: foo",
		"fts5: parse error",
	])("treats %j as the visitor's bad query", (message) => {
		expect(isQueryParseError(new Error(message))).toBe(true);
	});

	it.each([
		"SQLITE_BUSY: database is locked",
		"no such table: _emdash_fts_posts",
		"no such module: fts5",
		"SQLITE_ERROR: no such module: fts5",
		"D1_ERROR: network connection lost",
	])("does not hide %j", (message) => {
		expect(isQueryParseError(new Error(message))).toBe(false);
	});

	it("handles a thrown non-error", () => {
		expect(isQueryParseError("boom")).toBe(false);
	});
});
