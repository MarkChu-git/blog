import { describe, expect, it } from "vite-plus/test";

import { snippetLine } from "../../src/features/search/snippet";

describe("snippetLine", () => {
	it("is plain text: no marks, no entities, one line", () => {
		expect(snippetLine("a <mark>small</mark>\n tool&#39;s &lt;impact&gt;")).toBe(
			"a small tool's <impact>",
		);
	});

	it("decodes every entity the search escapes", () => {
		expect(snippetLine("&amp; &lt; &gt; &quot; &#39; &#x27;")).toBe("& < > \" ' '");
	});

	it("leaves an escaped mark in the text alone", () => {
		expect(snippetLine("&lt;mark&gt;x")).toBe("<mark>x");
	});

	it("cuts a long text between words", () => {
		expect(snippetLine("one two, three four", 10)).toBe("one two…");
		expect(snippetLine("abcdefghijkl", 5)).toBe("abcde…");
		expect(snippetLine("one two three", 7)).toBe("one two…");
		expect(snippetLine("one two... three", 12)).toBe("one two…");
	});

	it("keeps a text that just fits", () => {
		expect(snippetLine("one two", 7)).toBe("one two");
	});

	it("is empty for an empty snippet", () => {
		expect(snippetLine(" <mark></mark> ")).toBe("");
	});
});
