import { escapeText } from "entities";
import Fuse, { type FuseResultMatch } from "fuse.js";

import type { Locale } from "../../i18n/locale";
import { entryPath, notePath } from "../../inkstone/addresses";
import { entriesIn, type Entry } from "../../inkstone/entries";
import { parse, plainText } from "../../inkstone/html";
import { textsOf, type Space } from "../../inkstone/source";
import { ownPages } from "../../inkstone/terms";

/** One result. */
export interface Hit {
	collection: string;
	/** Empty for a note. */
	title: string;
	url: string;
	/** Escaped text around the first match, the matches in `<mark>`. */
	snippet: string;
}

interface Searched extends Omit<Hit, "snippet"> {
	text: string;
}

const KEYS = ["title", "text"];
const BEFORE = 16;
const LENGTH = { en: 160, zh: 80 } as const satisfies Record<Locale, number>;

/** Not in the middle of a word: back to where the one begins that stands there. */
const wordStart = (text: string, at: number) =>
	at - (/[\p{Script=Latin}\p{N}]+$/u.exec(text.slice(0, at))?.[0].length ?? 0);

function snippetOf(text: string, matches: readonly FuseResultMatch[], length: number): string {
	const found = matches.flatMap((m) => m.indices).toSorted((a, b) => a[0] - b[0]);
	const start = wordStart(text, Math.max(0, (found.at(0)?.[0] ?? 0) - BEFORE));
	const end = Math.min(start + length, text.length);
	let out = "";
	let from = start;
	for (const [first, last] of found) {
		// Two words may overlap, and the last match may lie behind the cut.
		const at = Math.max(first, from);
		const to = Math.min(last + 1, end);
		if (at < to) {
			out += `${escapeText(text.slice(from, at))}<mark>${escapeText(text.slice(at, to))}</mark>`;
			from = to;
		}
	}
	out += escapeText(text.slice(from, end));
	return `${start > 0 ? "…" : ""}${out}${end < text.length ? "…" : ""}`;
}

const searched = (
	entry: Entry,
	collection: string,
	url: string,
	title = entry.title,
): Searched => ({
	collection,
	title,
	url,
	text: [entry.excerpt, plainText(parse(entry.html))].filter(Boolean).join(" "),
});

/** What can be found in a space. */
const READ = {
	blog: async (locale) => {
		const all = await textsOf("blog");
		return [
			...entriesIn(all, locale).map((e) => searched(e, "posts", entryPath(locale, "posts", e))),
			...ownPages(all, locale).map((e) => searched(e, "pages", entryPath(locale, "pages", e))),
		];
	},
	// The title of a note is only its name in Inkstone.
	notes: async (locale) =>
		entriesIn(await textsOf("notes"), locale).map((e) =>
			searched(e, "notes", notePath(locale, e), ""),
		),
	docs: async (locale) =>
		entriesIn(await textsOf("docs"), locale).map((e) =>
			searched(e, "docs", entryPath(locale, "docs", e)),
		),
} satisfies Record<Space, (locale: Locale) => Promise<Searched[]>>;

/**
 * Everything published that contains every word of the query. A person's blog is small enough for
 * Fuse to look through every text, which also finds Chinese: an index would have to know where its
 * words end.
 */
export async function search(
	query: string,
	locale: Locale,
	{ only, limit = 30 }: { only?: string; limit?: number } = {},
): Promise<Hit[]> {
	const words = query.replaceAll('"', " ").split(/\s/u).filter(Boolean);
	if (words.length === 0) {
		return [];
	}
	const spaces = only === "posts" ? [READ.blog] : Object.values(READ);
	const lists = await Promise.all(spaces.map((readSpace) => readSpace(locale)));
	const fuse = new Fuse(
		lists.flat().filter(({ collection }) => !only || collection === only),
		{
			keys: [{ name: "title", weight: 4 }, "text"],
			useExtendedSearch: true,
			includeMatches: true,
		},
	);
	// `'"word"` is Fuse for "contains exactly this", but a bar in it would still be an "or".
	const patterns = words.map((word) => `'"${word.replaceAll("|", String.raw`\|`)}"`);
	return fuse
		.search(
			{ $and: patterns.map((pattern) => ({ $or: KEYS.map((key) => ({ [key]: pattern })) })) },
			{ limit },
		)
		.map(({ item: { text, title, url, collection }, matches }) => ({
			title,
			url,
			collection,
			snippet: snippetOf(text, matches?.filter((m) => m.key === "text") ?? [], LENGTH[locale]),
		}));
}
