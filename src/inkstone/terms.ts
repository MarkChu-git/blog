/**
 * What gathers entries: tags, which Inkstone has itself, and series and categories, which are
 * fields of a post (`scripts/setup-inkstone.ts`). A page of the blog with the slug or the title
 * that stands in the field says what the series is called in each language, what it is about, and
 * has its picture. Without one its name is what was typed in.
 */
import { otherLocale, type Locale } from "../i18n/locale";
import { entriesIn, inOrder, pagesIn, type Cover, type Entry, type Term } from "./entries";
import { introPath } from "./intros";
import type { Post } from "./source";

export type Kind = "series" | "category" | "tag";

export interface Group extends Term {
	description?: string;
	cover?: Cover;
	/** Which version of its page this is, when it has one. */
	release?: string;
	/** As the list has them, a series in reading order. */
	entries: Entry[];
}

/** "Just Enough" is `just-enough`. Chinese stays: it can stand in an address. */
export const slugOf = (name: string): string =>
	name
		.toLowerCase()
		.replaceAll(/[^\p{L}\p{N}]+/gu, "-")
		.replaceAll(/^-|-$/gu, "");

/** Which page is meant by a name, in whichever language it was typed in. */
function describer(posts: Post[], locale: Locale) {
	// What introduces a list is about nothing else, whatever a category is called.
	const [own, others] = [locale, otherLocale(locale)].map((l) =>
		pagesIn(posts, l).filter(({ slug }) => !introPath(l, slug)),
	);
	// Of two that are called the same the later one counts: a page of this language before one of the
	// other, and a slug before any title.
	const slugs = new Map([
		...[...others, ...own].map(({ slug, title }) => [slugOf(title), slug] as const),
		...[...others, ...own].map(({ slug }) => [slug, slug] as const),
	]);
	return (name: string): Omit<Group, "entries"> => {
		const slug = slugs.get(slugOf(name)) ?? slugOf(name);
		const page = own.find((p) => p.slug === slug);
		const other = others.find((p) => p.slug === slug);
		return {
			slug,
			label: page?.title ?? other?.title ?? name,
			description: page && (page.excerpt || page.description),
			cover: page?.cover ?? other?.cover,
			release: page?.release,
		};
	};
}

/** Every tag, series or category with something in it, the one with the newest entry first. */
export function groupsIn(posts: Post[], kind: Kind, locale: Locale): Group[] {
	const describe = describer(posts, locale);
	const groups = new Map<string, Group>();
	for (const entry of entriesIn(posts, locale)) {
		const name = kind === "tag" ? undefined : entry[kind];
		const terms = kind === "tag" ? entry.tags : name ? [describe(name)] : [];
		for (const term of terms) {
			const group = groups.get(term.slug) ?? { ...term, entries: [] };
			group.entries.push(entry);
			groups.set(term.slug, group);
		}
	}
	const all = [...groups.values()];
	if (kind === "series") {
		for (const group of all) {
			group.entries = inOrder(group.entries);
		}
	}
	return all;
}

export const groupIn = (
	posts: Post[],
	kind: Kind,
	slug: string,
	locale: Locale,
): Group | undefined => groupsIn(posts, kind, locale).find((group) => group.slug === slug);

/** The series or category that a page only describes, and whose own page is somewhere else. */
export const describedBy = (posts: Post[], slug: string, locale: Locale): Kind | undefined =>
	(["series", "category"] as const).find((kind) => groupIn(posts, kind, slug, locale));

/** The pages that are read as pages: they neither introduce a list nor describe a series. */
export function ownPages(posts: Post[], locale: Locale): Entry[] {
	const described = new Set(
		(["series", "category"] as const).flatMap((kind) =>
			groupsIn(posts, kind, locale).map(({ slug }) => slug),
		),
	);
	return pagesIn(posts, locale).filter(
		({ slug }) => !introPath(locale, slug) && !described.has(slug),
	);
}

/** "Part 1: ", "（1）：", "第一篇：" and the like, once the name of the series is gone. */
const NUMBERING =
	/^(?:part|第)?\s*[\d一二三四五六七八九十]+\s*[部篇章节]?分?\s*(?:\p{P}[\s\p{P}]*|$)/iu;

/**
 * The title of a part without what its card says already: "Tools, Part 2: Knives" is "Knives" in
 * the series "Tools", where it has its number beside it.
 */
export function partTitle(series: string, title: string): string {
	if (!title.toLowerCase().startsWith(series.toLowerCase())) {
		return title;
	}
	const rest = title.slice(series.length);
	// "Toolsmiths" and "Tools for writing" only begin with the same word.
	const mark = /^(?:\s*\p{P}[\s\p{P}]*|\s+(?=part\s*\d|第))/iu.exec(rest);
	const own = mark ? rest.slice(mark[0].length).replace(NUMBERING, "") : "";
	return own === "" ? title : own;
}
