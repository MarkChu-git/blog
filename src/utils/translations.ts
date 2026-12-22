import { getTaxonomyTerms, getTranslations, type TaxonomyTerm } from "emdash";

import { localePath, otherLocale, type Locale } from "../i18n/locale";

/** Where the language switch leads, and whether that is this page's translation or only its list. */
export interface OtherVersion {
	href: string;
	isTranslation: boolean;
}

/** Collections whose entries have a page of their own, and where they are listed. */
const LISTS = { posts: "/posts", projects: "/projects", docs: "/docs", pages: "/" } as const;

/** The address of an entry. Its `id` carries the language, so the address is built from the slug. */
export function entryPath(
	locale: Locale,
	collection: keyof typeof LISTS,
	entry: { data: { id: string; slug?: string | null } },
): string {
	return localePath(locale, `/${collection}/${entry.data.slug ?? entry.data.id}`);
}

export const hasPages = (collection: string | undefined): collection is keyof typeof LISTS =>
	collection !== undefined && Object.hasOwn(LISTS, collection);

/**
 * The address of an entry's share card (src/pages/og). It changes with the entry, because the
 * services that show it keep a picture for as long as its address stays the same.
 */
export function cardPath(
	locale: Locale,
	collection: keyof typeof LISTS,
	entry: { data: { id: string; slug?: string | null; updatedAt: Date } },
): string {
	const path = `/og/${collection}/${entry.data.slug ?? entry.data.id}.jpg`;
	return `${localePath(locale, path)}?v=${entry.data.updatedAt.getTime().toString(36)}`;
}

/** An entry's published translation, or the list it would be in. */
export async function otherEntry(
	locale: Locale,
	collection: keyof typeof LISTS,
	id: string,
): Promise<OtherVersion> {
	const other = otherLocale(locale);
	const { translations } = await getTranslations(collection, id);
	const found = translations.find((t) => t.locale === other && t.status === "published" && t.slug);
	return found?.slug
		? { href: localePath(other, `/${collection}/${found.slug}`), isTranslation: true }
		: { href: localePath(other, LISTS[collection]), isTranslation: false };
}

const flat = (terms: TaxonomyTerm[]): TaxonomyTerm[] =>
	terms.flatMap((term) => [term, ...flat(term.children)]);

/** The page of the same category, tag or series, or the list it would be in. */
export async function otherTerm(locale: Locale, term: TaxonomyTerm): Promise<OtherVersion> {
	const other = otherLocale(locale);
	const terms = flat(await getTaxonomyTerms(term.name, { locale: other, includeCounts: false }));
	const found = terms.find((t) => t.translationGroup === (term.translationGroup ?? term.id));
	return found
		? { href: localePath(other, `/${term.name}/${found.slug}`), isTranslation: true }
		: {
				href: localePath(other, term.name === "series" ? "/series" : "/posts"),
				isTranslation: false,
			};
}
