import { localePath, otherLocale, type Locale } from "../i18n/locale";
import { read, type Entry } from "./entries";
import { listOf, oneOf, type Post, type Space } from "./source";
import { groupIn, type Kind } from "./terms";

/** What has a page of its own for each entry: the space it is in, and the list of all of them. */
export const COLLECTIONS = {
	posts: { space: "blog", list: "/posts" },
	pages: { space: "blog", list: "/" },
	docs: { space: "docs", list: "/docs" },
} as const satisfies Record<string, { space: Space; list: string }>;

export type Collection = keyof typeof COLLECTIONS;

export const hasPages = (name: string | undefined): name is Collection =>
	name !== undefined && Object.hasOwn(COLLECTIONS, name);

/** Where the page of an entry is. */
export const entryPath = (
	locale: Locale,
	collection: Collection,
	{ slug }: Pick<Entry, "slug">,
): string => localePath(locale, `/${collection}/${encodeURIComponent(slug)}`);

/** The same as Markdown (src/inkstone/markdown.ts). */
export const markdownPath = (path: string): string => `${path}.md`;

/** Notes share one page, so a note is a place on it. */
export const notePath = (locale: Locale, { slug }: Pick<Entry, "slug">, query = ""): string =>
	`${localePath(locale, "/notes")}${query}#${encodeURIComponent(slug)}`;

/**
 * Where the share card of an entry is. The version makes a new address of it when the entry
 * changes, since the apps that show such cards keep them for weeks.
 */
export const cardPath = (
	locale: Locale,
	collection: Collection,
	{ slug, release }: Pick<Entry, "slug" | "release">,
): string =>
	`${localePath(locale, `/og/${collection}/${encodeURIComponent(slug)}.jpg`)}?v=${encodeURIComponent(release)}`;

/** This page in the other language, or the nearest thing to it. */
export interface OtherVersion {
	href: string;
	/** It says the same, so search engines may be told. */
	isTranslation: boolean;
}

/** The same entry in the other language, or the list it would be in. */
export function otherEntry(locale: Locale, collection: Collection, entry: Entry): OtherVersion {
	const other = otherLocale(locale);
	return entry.isTranslated
		? { href: entryPath(other, collection, entry), isTranslation: true }
		: { href: localePath(other, COLLECTIONS[collection].list), isTranslation: false };
}

export const groupPath = (locale: Locale, kind: Kind, slug: string): string =>
	localePath(locale, `/${kind}/${encodeURIComponent(slug)}`);

/** The page of the same tag, series or category, or the list it would be in. */
export function otherGroup(locale: Locale, kind: Kind, posts: Post[], slug: string): OtherVersion {
	const other = otherLocale(locale);
	return groupIn(posts, kind, slug, other)
		? { href: groupPath(other, kind, slug), isTranslation: true }
		: {
				href: localePath(other, kind === "series" ? "/series" : "/posts"),
				isTranslation: false,
			};
}

/** An entry for its page, or where else to send the reader; `null` when there is nothing at all. */
export type Found =
	| { entry: Entry; elsewhere?: undefined }
	/** For good when the slug has changed, for now when a translation may still come. */
	| { elsewhere: string; status: 301 | 302 }
	| null;

export async function findEntry(
	collection: Collection,
	slug: string | undefined,
	locale: Locale,
): Promise<Found> {
	const post = slug ? await oneOf(COLLECTIONS[collection].space, slug) : null;
	if (!post || (post.visibility === "page") !== (collection === "pages")) {
		return null;
	}
	const entry = read(post, locale);
	if (!entry) {
		// No translation: the page is the original's, at its own address.
		return read(post, otherLocale(locale))
			? { elsewhere: entryPath(otherLocale(locale), collection, post), status: 302 }
			: null;
	}
	return post.slug === slug
		? { entry }
		: { elsewhere: entryPath(locale, collection, post), status: 301 };
}

/** A tag, series or category with the list it is from, for its page, or where else to look. */
export async function findGroup(kind: Kind, slug: string | undefined, locale: Locale) {
	const posts = await listOf("blog");
	const group = slug ? groupIn(posts, kind, slug, locale) : undefined;
	if (group) {
		return { group, posts };
	}
	// Nothing in it in this language: it has only the page in the other one.
	const other = otherLocale(locale);
	return slug && groupIn(posts, kind, slug, other)
		? { elsewhere: groupPath(other, kind, slug) }
		: null;
}

/** What a page answers when there is nothing at its address: Astro puts 404.astro in its place. */
export const notFound = () => new Response(null, { status: 404 });
