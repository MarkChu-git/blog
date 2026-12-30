import { describe, expect, it } from "vite-plus/test";

import { cleanQuery, MAX_QUERY_LENGTH } from "../../src/features/search/search-query";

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
