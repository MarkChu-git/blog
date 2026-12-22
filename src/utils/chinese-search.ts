import { extractPlainText, getEmDashCollection } from "emdash";
import Fuse, { type FuseResultMatch } from "fuse.js";
import { escape } from "html-escaper";

import { localePath } from "../i18n/locale";

/**
 * Search in Chinese. EmDash's index cuts text into words at spaces, and Chinese has none: a whole
 * clause is one word there, and only its beginning can be found. A person's blog is small enough
 * for Fuse to look through every text instead.
 */
const COLLECTIONS = ["posts", "notes", "docs", "projects"] as const;

type SearchedCollection = (typeof COLLECTIONS)[number];

/** One result, in the shape of EmDash's own. */
export interface ChineseHit {
	collection: SearchedCollection;
	slug: string;
	title: string;
	url: string;
	/** Escaped text around the first match, the matches in `<mark>`. */
	snippet: string;
}

const KEYS = ["title", "text"];
const BEFORE = 16;
const LENGTH = 80;

function snippetOf(text: string, matches: readonly FuseResultMatch[]): string {
	const found = matches.flatMap((m) => m.indices).toSorted((a, b) => a[0] - b[0]);
	const start = Math.max(0, (found.at(0)?.[0] ?? 0) - BEFORE);
	const end = Math.min(start + LENGTH, text.length);
	let out = "";
	let from = start;
	for (const [first, last] of found) {
		// Two words may overlap, and the last match may lie behind the cut.
		const at = Math.max(first, from);
		const to = Math.min(last + 1, end);
		if (at < to) {
			out += `${escape(text.slice(from, at))}<mark>${escape(text.slice(at, to))}</mark>`;
			from = to;
		}
	}
	out += escape(text.slice(from, end));
	return `${start > 0 ? "…" : ""}${out}${end < text.length ? "…" : ""}`;
}

/** Everything published in Chinese that contains every word of the query. */
export async function searchChinese(
	query: string,
	{
		collections = COLLECTIONS,
		limit = 30,
	}: { collections?: readonly SearchedCollection[]; limit?: number } = {},
): Promise<ChineseHit[]> {
	const words = query.replaceAll('"', " ").split(/\s+/u).filter(Boolean);
	if (words.length === 0) {
		return [];
	}
	const lists = await Promise.all(
		collections.map(async (collection) => {
			const { entries, error } = await getEmDashCollection(collection, {
				locale: "zh",
				orderBy: { published_at: "desc" },
			});
			if (error) {
				throw error;
			}
			return entries.map(({ data }) => {
				const slug = data.slug ?? data.id;
				const lead = "excerpt" in data ? data.excerpt : "summary" in data ? data.summary : "";
				return {
					collection,
					slug,
					title: ("title" in data ? data.title : null) ?? "",
					url: localePath("zh", `/${collection}/${slug}`),
					text: [lead, extractPlainText(data.content)]
						.filter(Boolean)
						.join(" ")
						.replaceAll(/\s+/gu, " "),
				};
			});
		}),
	);
	const fuse = new Fuse(lists.flat(), {
		keys: [{ name: "title", weight: 4 }, "text"],
		useExtendedSearch: true,
		ignoreLocation: true,
		includeMatches: true,
	});
	// `'"word"` is Fuse for "contains exactly this".
	return fuse
		.search(
			{ $and: words.map((w) => ({ $or: KEYS.map((key) => ({ [key]: `'"${w}"` })) })) },
			{ limit },
		)
		.map(({ item, matches }) => ({
			collection: item.collection,
			slug: item.slug,
			title: item.title,
			url: item.url,
			snippet: snippetOf(item.text, matches?.filter((m) => m.key === "text") ?? []),
		}));
}
