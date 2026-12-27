/**
 * What Inkstone published, as this site reads it: in one language, with its dates as dates. A list
 * is fetched once for a page (`source.ts`) and everything here is read out of it, so that a page
 * asks for as little as it can.
 */
import { otherLocale, type Locale } from "../i18n/locale";
import type { Post, Text } from "./source";

/** A tag, a series or a category: what the page about it is called, and where it is. */
export interface Term {
	slug: string;
	label: string;
}

export interface Cover {
	src: string;
	alt: string;
}

export interface Entry {
	id: string;
	/** The same in every language. */
	slug: string;
	/** Which version of it this is. A page says so, and Inkstone sees by it that it is live. */
	release: string;
	title: string;
	excerpt: string;
	/** For search engines and shared links. */
	description: string;
	publishedAt: Date;
	updatedAt: Date;
	cover?: Cover;
	tags: Term[];
	/** As somebody typed it in: the slug or the name of a series. */
	series?: string;
	category?: string;
	words: number;
	authors: Post["authors"];
	noindex: boolean;
	canonical: string;
	/** It can also be read in the other language. */
	isTranslated: boolean;
	/** Empty in a list. */
	html: string;
}

/** The text of an entry in a language of the site: `zh` is also what is written as `zh-Hans`. */
function textIn(post: Post, locale: Locale): Text | undefined {
	return Object.entries(post.texts).find(
		([lang]) => lang === locale || lang.startsWith(`${locale}-`),
	)?.[1];
}

const field = (post: Post, name: string): string | undefined => {
	const value = post.fields?.[name];
	return typeof value === "string" && value.trim() ? value.trim() : undefined;
};

export function read(post: Post, locale: Locale): Entry | undefined {
	const text = textIn(post, locale);
	return (
		text && {
			id: post.id,
			slug: post.slug,
			release: post.release,
			title: text.title,
			excerpt: text.excerpt,
			description: text.seo.description,
			publishedAt: new Date(post.publishedAt),
			updatedAt: new Date(post.updatedAt),
			cover: post.shareImage ? { src: post.shareImage, alt: post.shareImageAlt } : undefined,
			tags: post.tags.map(({ slug, name, names }) => ({ slug, label: names[locale] || name })),
			series: field(post, "series"),
			category: field(post, "category"),
			words: text.words,
			authors: post.authors,
			noindex: post.noindex || post.visibility === "unlisted",
			canonical: post.canonical,
			isTranslated: !!textIn(post, otherLocale(locale)),
			html: text.html,
		}
	);
}

const inLocale = (posts: Post[], locale: Locale): Entry[] =>
	posts.flatMap((post) => read(post, locale) ?? []);

/** What belongs in a list: no pages, and nothing that only whoever has its address may find. */
export const entriesIn = (posts: Post[], locale: Locale): Entry[] =>
	inLocale(
		posts.filter(({ visibility }) => visibility === "public"),
		locale,
	);

/** A page of the blog, such as About, or the one that describes a series. */
export const pagesIn = (posts: Post[], locale: Locale): Entry[] =>
	inLocale(
		posts.filter(({ visibility }) => visibility === "page"),
		locale,
	);

/** Oldest first. Those of the same moment, such as the demo content, go by their slug. */
export const inOrder = (entries: Entry[]): Entry[] =>
	entries.toSorted(
		(a, b) => a.publishedAt.getTime() - b.publishedAt.getTime() || a.slug.localeCompare(b.slug),
	);

/** Minutes to read: 200 English words or 500 Chinese characters each. */
export const readingTime = ({ words }: Pick<Entry, "words">, locale: Locale): number =>
	Math.max(1, Math.ceil(words / (locale === "zh" ? 500 : 200)));
