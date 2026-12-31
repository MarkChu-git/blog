/**
 * What Inkstone published, as this site reads it: in one language, with its dates as dates. A list
 * is fetched once for a page (`source.ts`) and everything here is read out of it, so that a page
 * asks for as little as it can.
 */
import { escapeText } from "entities";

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
	/** For search engines, shared links and the tab: the title, unless another was written for them. */
	seoTitle: string;
	excerpt: string;
	/** For search engines and shared links. */
	description: string;
	publishedAt: Date;
	updatedAt: Date;
	cover?: Cover;
	/** What is said under the cover on its page, as HTML, and whose picture it is. */
	coverWords?: { html: string; by?: { name: string; url: string } };
	tags: Term[];
	/** As somebody typed it in: the slug or the name of a series. */
	series?: string;
	category?: string;
	words: number;
	authors: Post["authors"];
	noindex: boolean;
	canonical: string;
	/** Its language as Inkstone has it: `zh-Hans` where the site says `zh`. */
	lang: string;
	/** Agents may have it as Markdown. Not known where nobody asked for that (source.ts). */
	hasMarkdown: boolean;
	/** It can also be read in the other language. */
	isTranslated: boolean;
	/** Empty in a list. */
	html: string;
}

/** The text of an entry in a language of the site: `zh` is also what is written as `zh-Hans`. */
function textIn(post: Post, locale: Locale): [lang: string, text: Text] | undefined {
	return Object.entries(post.texts).find(
		([lang]) => lang === locale || lang.startsWith(`${locale}-`),
	);
}

const field = (post: Post, name: string): string | undefined => {
	const value = post.fields?.[name];
	return typeof value === "string" && value.trim() ? value.trim() : undefined;
};

/** The line under the cover, and the name of its photographer, who comes with a picture of Unsplash. */
function wordsUnderCover(post: Post): Entry["coverWords"] {
	const html = post.shareImageCaptionHtml ?? escapeText(post.shareImageCaption);
	const by = post.shareImageBy?.name ? post.shareImageBy : undefined;
	return post.shareImage && (html || by) ? { html, by } : undefined;
}

export function read(post: Post, locale: Locale): Entry | undefined {
	const found = textIn(post, locale);
	if (!found) {
		return undefined;
	}
	const [lang, text] = found;
	return {
		id: post.id,
		slug: post.slug,
		release: post.release,
		title: text.title,
		seoTitle: text.seo.title || text.title,
		excerpt: text.excerpt,
		description: text.seo.description,
		publishedAt: new Date(post.publishedAt),
		updatedAt: new Date(post.updatedAt),
		cover: post.shareImage ? { src: post.shareImage, alt: post.shareImageAlt } : undefined,
		coverWords: wordsUnderCover(post),
		tags: post.tags.map(({ slug, name, names }) => ({ slug, label: names[locale] || name })),
		series: field(post, "series"),
		category: field(post, "category"),
		words: text.words,
		authors: post.authors,
		noindex: post.noindex || post.visibility === "unlisted",
		canonical: post.canonical,
		lang,
		hasMarkdown: text.clean !== undefined,
		isTranslated: !!textIn(post, otherLocale(locale)),
		html: text.html,
	};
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
