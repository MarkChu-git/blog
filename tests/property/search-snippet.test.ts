// @vitest-environment jsdom
import { render } from "@testing-library/react";
import * as fc from "fast-check";
import { createElement } from "react";
import { describe, expect, it } from "vite-plus/test";

import { SearchPage } from "../../src/features/search/SearchPage";
import { must } from "../component/helpers";

/** What a search index does to plain text before wrapping matches in <mark>. */
const escapeHtml = (s: string) =>
	// nosemgrep: detect-replaceall-sanitization -- test oracle that models the library's escaper
	s
		.replaceAll("&", "&amp;")
		.replaceAll("<", "&lt;")
		.replaceAll(">", "&gt;")
		.replaceAll('"', "&quot;")
		.replaceAll("'", "&#39;");

interface Segment {
	text: string;
	marked: boolean;
}

// Arbitrary text, with a bias towards the characters that matter.
const text = fc.oneof(
	fc.string({ maxLength: 20 }),
	fc.stringMatching(/^[<>&"'/a-z; #x0-9]{0,24}$/u),
	fc.constantFrom(
		"<script>alert(1)</script>",
		"<img src=x onerror=alert(1)>",
		"&lt;b&gt;",
		"&amp;amp;",
		"</mark><mark>",
		"<mark>",
	),
);

/** Plain, mark, plain, mark, ... plain: the shape FTS produces. */
const segments = fc.array(fc.tuple(text, text), { maxLength: 4 }).chain((pairs) =>
	text.map((last) => [
		...pairs.flatMap(([plain, marked]): Segment[] => [
			{ text: plain, marked: false },
			{ text: marked, marked: true },
		]),
		{ text: last, marked: false },
	]),
);

const toSnippet = (segs: Segment[]) =>
	segs.map((s) => (s.marked ? `<mark>${escapeHtml(s.text)}</mark>` : escapeHtml(s.text))).join("");

function renderHit(snippet: string, title = "T") {
	const view = render(
		createElement(SearchPage, { query: "q", results: [{ href: "/posts/p", title, snippet }] }),
	);
	const link = must(view.container.querySelector<HTMLElement>("ol a"));
	return { link, unmount: view.unmount };
}

describe("searchPage snippet", () => {
	it("round-trips: the visible text is exactly the original text", async () => {
		await fc.assert(
			fc.property(segments, (segs) => {
				const { link, unmount } = renderHit(toSnippet(segs));
				try {
					expect(link.textContent).toBe(`T${segs.map((s) => s.text).join("")}`);
				} finally {
					unmount();
				}
			}),
			{ numRuns: 60 },
		);
	});

	it("marks exactly the matched segments, in order", async () => {
		await fc.assert(
			fc.property(segments, (segs) => {
				const { link, unmount } = renderHit(toSnippet(segs));
				try {
					const marked = segs.filter((s) => s.marked).map((s) => s.text);
					expect([...link.querySelectorAll("mark")].map((m) => m.textContent)).toStrictEqual(
						marked,
					);
				} finally {
					unmount();
				}
			}),
			{ numRuns: 60 },
		);
	});

	it("never creates an element other than <mark> from snippet text", async () => {
		await fc.assert(
			fc.property(segments, (segs) => {
				const { link, unmount } = renderHit(toSnippet(segs));
				try {
					const risky = link.querySelectorAll(
						"script, img, iframe, object, embed, a, b, i, style, svg",
					);
					expect(risky).toHaveLength(0);
					expect(link.innerHTML).not.toContain("<script");
				} finally {
					unmount();
				}
			}),
			{ numRuns: 60 },
		);
	});

	it("renders any title as text, never as markup", async () => {
		await fc.assert(
			fc.property(text, (title) => {
				const { link, unmount } = renderHit("", title);
				try {
					expect(link.querySelector("h2")?.textContent).toBe(title);
					expect(link.querySelector("h2")?.children).toHaveLength(0);
				} finally {
					unmount();
				}
			}),
			{ numRuns: 60 },
		);
	});
});
