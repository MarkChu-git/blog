import type { PortableTextBlock } from "emdash";
import { describe, it } from "vite-plus/test";

import { formatDate, formatDateShort } from "../../src/ui/format";
import { postSlugFromHref, postTitleName } from "../../src/ui/motion";
import { getReadingTime } from "../../src/utils/reading-time";
import { safeHref } from "../../src/utils/safe-href";
import { resolveBlogSiteIdentity } from "../../src/utils/site-identity";
import { allEntries, collectionOf, portableTextOf } from "../schema/support/seed";

/**
 * Informational micro-benchmarks for the helpers that run on every request. They assert nothing:
 * run `bun run bench` to compare before and after a change.
 */
const longPost: PortableTextBlock[] = Array.from({ length: 400 }, (_, i) => ({
	_type: "block",
	_key: `k${i}`,
	style: "normal",
	children: [{ _type: "span", _key: `s${i}`, text: "word ".repeat(60) }],
})) as PortableTextBlock[];

const seeded = allEntries().flatMap(({ collection, entry }) =>
	portableTextOf(entry, collectionOf(collection)),
) as PortableTextBlock[];

const hrefs = [
	"/posts/hello",
	"https://example.com/a?b=c#d",
	"mailto:me@example.com",
	"javascript:alert(1)",
	"//evil.test",
	"  /padded  ",
	"contact.html",
];

describe("reading time", () => {
	it("scales with document size", async ({ bench }) => {
		await bench.compare(
			bench("400 blocks (about 24k words)", () => {
				getReadingTime(longPost);
			}),
			bench("every seeded document", () => {
				getReadingTime(seeded);
			}),
			bench("empty content", () => {
				getReadingTime([]);
			}),
		);
	});
});

describe("href sanitising", () => {
	it("handles a mix of safe and hostile hrefs", async ({ bench }) => {
		await bench("mixed safe and hostile hrefs", () => {
			for (const href of hrefs) {
				safeHref(href);
			}
		}).run();
	});
});

describe("site identity", () => {
	it("resolves with and without settings", async ({ bench }) => {
		await bench.compare(
			bench("settings with a logo", () => {
				resolveBlogSiteIdentity({
					title: "My Blog",
					logo: { mediaId: "m1", alt: "logo", url: "/logo.png" },
				});
			}),
			bench("empty settings", () => {
				resolveBlogSiteIdentity();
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
