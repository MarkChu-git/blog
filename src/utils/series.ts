import { getEmDashCollection, getTaxonomyTerms, type TaxonomyTerm } from "emdash";

import { localePath, otherLocale, type Locale } from "../i18n/locale";
import { coverImage } from "./cover-image";
import { entryPath } from "./translations";

interface Dated {
	id: string;
	data: { publishedAt?: Date | null };
}

/** Oldest first. Posts of the same moment, such as the demo content, go by their slug. */
export const inOrder = <T extends Dated>(posts: T[]): T[] =>
	posts.toSorted(
		(a, b) =>
			(a.data.publishedAt?.getTime() ?? 0) - (b.data.publishedAt?.getTime() ?? 0) ||
			a.id.localeCompare(b.id),
	);

/** The same in every language. */
const groupOf = (term: Pick<TaxonomyTerm, "id" | "translationGroup">) =>
	term.translationGroup ?? term.id;

/**
 * The pictures of the series: entries of Series covers (in the admin), each given to its series
 * there. EmDash's terms have a name and a description only. One picture does for both languages,
 * unless the other one has its own. A site without that content type has no covers.
 */
export async function seriesCovers(locale: Locale) {
	const found = await Promise.all(
		[locale, otherLocale(locale)].map((l) => getEmDashCollection("series_covers", { locale: l })),
	);
	const covers = found.flatMap(({ entries }) => entries.map(({ data }) => data));
	return {
		coverOf: (term: TaxonomyTerm): unknown =>
			covers.find((cover) =>
				Object.values(cover.terms ?? {})
					.flat()
					.some((given) => groupOf(given) === groupOf(term)),
			)?.featured_image,
		cacheHints: found.map(({ cacheHint }) => cacheHint),
	};
}

/**
 * Every series with something in it, in the order set in the admin, its posts in reading order and
 * its cover. One query for the posts of all of them.
 */
export async function allSeries(locale: Locale) {
	const [terms, { coverOf, cacheHints }] = await Promise.all([
		getTaxonomyTerms("series", { locale, includeCounts: false }),
		seriesCovers(locale),
	]);
	// A series without a translation is not listed in the other language.
	const own = terms.filter((term) => term.locale === locale);
	if (own.length === 0) {
		return { series: [], cacheHints };
	}
	const { entries, cacheHint } = await getEmDashCollection("posts", {
		locale,
		where: { series: own.map((term) => term.slug) },
	});
	const series = own.map((term) => ({
		term,
		cover: coverOf(term),
		posts: inOrder(
			entries.filter((post) => post.data.terms?.series.some(({ slug }) => slug === term.slug)),
		),
	}));
	return {
		series: series.filter(({ posts }) => posts.length > 0),
		cacheHints: [cacheHint, ...cacheHints],
	};
}

type Series = Awaited<ReturnType<typeof allSeries>>["series"][number];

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

/** A series as its card shows it (src/ui/article/SeriesCards.tsx). */
export const seriesCard = async (locale: Locale, { term, cover, posts }: Series, page: URL) => ({
	title: term.label,
	href: localePath(locale, `/series/${term.slug}`),
	description: term.description,
	image: await coverImage(cover, page),
	parts: posts.map((post) => ({
		title: partTitle(term.label, post.data.title),
		href: entryPath(locale, "posts", post),
	})),
});
