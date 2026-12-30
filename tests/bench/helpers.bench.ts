import { describe, it } from "vite-plus/test";

import { prepareThought } from "../../src/features/notes/thought";
import { parse, piecesOf, plainText } from "../../src/inkstone/html";
import { formatDate, formatDateShort } from "../../src/ui/format";
import { postSlugFromHref, postTitleName } from "../../src/ui/motion";

/**
 * Informational micro-benchmarks for the helpers that run on every request. They assert nothing:
 * run `bun run bench` to compare before and after a change.
 */
const paragraph = `<p>${"word ".repeat(60)}<a href="/a">link</a></p>`;
const section = `${paragraph.repeat(10)}<pre><code class="language-ts">const a = 1;</code></pre>`;
const long = section.repeat(40);

describe("a text of Inkstone", () => {
	it("scales with its length", async ({ bench }) => {
		await bench.compare(
			bench("400 paragraphs in pieces (about 24k words)", () => {
				piecesOf(long);
			}),
			bench("one paragraph in pieces", () => {
				piecesOf(paragraph);
			}),
			bench("400 paragraphs as words, for the search", () => {
				plainText(parse(long));
			}),
			bench("a thought for the lens", () => {
				prepareThought(paragraph, "en");
			}),
		);
	});
});

describe("date formatting", () => {
	const iso = "2026-03-01T12:00:00Z";

	it("formats ISO strings, Dates and invalid input", async ({ bench }) => {
		await bench.compare(
			bench("formatDate (ISO string)", () => {
				formatDate(iso);
			}),
			bench("formatDateShort (Date)", () => {
				formatDateShort(new Date(iso));
			}),
			bench("formatDate (invalid input)", () => {
				formatDate("not a date");
			}),
		);
	});
});

describe("view-transition names", () => {
	it("round-trips a slug through its href", async ({ bench }) => {
		await bench("slug round-trip", () => {
			postSlugFromHref("/posts/building-for-the-long-term");
			postTitleName("building-for-the-long-term");
		}).run();
	});
});
