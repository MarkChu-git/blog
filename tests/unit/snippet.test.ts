import { describe, expect, it } from "vite-plus/test";

import { snippetLine } from "../../src/utils/snippet";

describe("snippetLine", () => {
	it("is plain text: no marks, no entities, one line", () => {
		expect(snippetLine("a <mark>small</mark>\n tool&#39;s &lt;impact&gt;")).toBe(
			"a small tool's <impact>",
		);
	});

	it("leaves an escaped mark in the text alone", () => {
		expect(snippetLine("&lt;mark&gt;x")).toBe("<mark>x");
	});

	it("cuts a long text between words", () => {
		expect(snippetLine("one two, three four", 10)).toBe("one two…");
		expect(snippetLine("abcdefghijkl", 5)).toBe("abcde…");
	});

	it("is empty for an empty snippet", () => {
		expect(snippetLine(" <mark></mark> ")).toBe("");
	});
});
