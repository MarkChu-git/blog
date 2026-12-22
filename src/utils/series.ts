import { getEmDashCollection, getTaxonomyTerms } from "emdash";

import { localePath, type Locale } from "../i18n/locale";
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

/**
 * Every series with something in it, in the order set in the admin, and its posts in reading order.
 * One query for the posts of all of them.
 */
export async function allSeries(locale: Locale) {
	const terms = await getTaxonomyTerms("series", { locale, includeCounts: false });
	// A series without a translation is not listed in the other language.
	const own = terms.filter((term) => term.locale === locale);
	if (own.length === 0) {
		return { series: [], cacheHint: {} };
	}
	const { entries, cacheHint } = await getEmDashCollection("posts", {
		locale,
		where: { series: own.map((term) => term.slug) },
	});
	const series = own.map((term) => ({
		term,
		posts: inOrder(
			entries.filter((post) => post.data.terms?.series.some(({ slug }) => slug === term.slug)),
		),
	}));
	return { series: series.filter(({ posts }) => posts.length > 0), cacheHint };
}

type Series = Awaited<ReturnType<typeof allSeries>>["series"][number];

/** A series as its card shows it (src/ui/article/SeriesCards.tsx). */
export const seriesCard = (locale: Locale, { term, posts }: Series) => ({
	title: term.label,
	href: localePath(locale, `/series/${term.slug}`),
	description: term.description,
	parts: posts.map((post) => ({
		title: post.data.title,
		href: entryPath(locale, "posts", post),
	})),
});
