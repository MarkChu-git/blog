/** What the pages show, read through Payload's Local API. Runs on the server only. */
import config from "@payload-config";
import { getRequest } from "@tanstack/react-start/server";
import { env } from "cloudflare:workers";
import { getPayload, type Where } from "payload";

import { localePath, otherLocale, type Locale } from "../../../src/i18n/locale";
import { pageStrings } from "../../../src/i18n/page";
import { siteConfig } from "../../../src/site.config";
import { formatDate } from "../../../src/ui/format";
import { getHighlighter, resolveLanguage } from "../../../src/utils/highlighter";
import { partTitle } from "../../../src/utils/part-title";
import { getReadingTime } from "../../../src/utils/reading-time";
import { snippetLine } from "../../../src/utils/snippet";
import { lookOf, prepareThought, saidIn } from "../../../src/utils/thought";
import type { Media, Post, Series } from "../payload-types";
import { toPortable, type PortableBlock } from "./portable";

/** One instance for the life of the isolate; Payload keeps it. */
const cms = () => getPayload({ config });

const isDoc = <T extends object>(value: T | number | string | null | undefined): value is T =>
	typeof value === "object" && value !== null;

const dateOf = (value: string | null | undefined) => (value ? new Date(value) : null);

/** What the site says when nobody has written it: a draft has no title at first. */
const titleOf = (locale: Locale, title: string | null | undefined) =>
	title || pageStrings[locale].untitled;

const plain = (blocks: PortableBlock[]) =>
	blocks
		.map(({ children = [] }) => children.map(({ text }) => text).join(""))
		.filter(Boolean)
		.join(" ");

function picture(value: Media | number | null | undefined) {
	return isDoc(value) && value.url
		? {
				src: value.url,
				alt: value.alt,
				width: value.width ?? undefined,
				height: value.height ?? undefined,
			}
		: undefined;
}

/** The text of an entry, its code already in colour. */
async function textOf(content: unknown, locale: Locale): Promise<PortableBlock[]> {
	const blocks = toPortable(content, locale);
	if (!blocks.some(({ _type }) => _type === "code")) {
		return blocks;
	}
	const highlighter = await getHighlighter();
	return blocks.map((block) =>
		block._type === "code"
			? {
					...block,
					html: highlighter.codeToHtml(typeof block.code === "string" ? block.code : "", {
						lang: resolveLanguage(highlighter, String(block.language ?? "text")),
						themes: { light: "cat-light", dark: "cat-dark" },
						defaultColor: false,
					}),
				}
			: block,
	);
}

/** What every page has: the site's name and its menu. */
export async function frame(locale: Locale) {
	const payload = await cms();
	const settings = await payload.findGlobal({ slug: "settings", locale });
	const words = siteConfig.translations[locale];
	return {
		locale,
		/** For the addresses in the head, which have to be whole. */
		origin: env.SITE_URL ?? new URL(getRequest().url).origin,
		siteTitle: settings.title || siteConfig.fallbackTitle,
		tagline: settings.tagline || words?.tagline || siteConfig.fallbackTagline,
		// An entry without a name in this language gets the site's own word for it, or is left out.
		menu: (settings.menu ?? []).flatMap(({ label, url }) => {
			const name = label || pageStrings[locale].menu[url];
			return name ? [{ label: name, url: localePath(locale, url) }] : [];
		}),
	};
}

/** The site asks for itself, not for the visitor: every query here says what may be seen. */
const asSite = { overrideAccess: true } as const;

/** Posts published in this language, the newest first. */
async function posts(locale: Locale, where: Where = {}, limit = 0) {
	const payload = await cms();
	const { docs } = await payload.find({
		collection: "posts",
		locale,
		depth: 1,
		limit,
		pagination: false,
		sort: "-publishedAt",
		where: { and: [{ _status: { equals: "published" } }, where] },
		...asSite,
	});
	return docs;
}

/** The same without their texts, for the ways from one post to another. */
async function titles(locale: Locale, where: Where = {}) {
	const payload = await cms();
	const { docs } = await payload.find({
		collection: "posts",
		locale,
		depth: 1,
		pagination: false,
		sort: "-publishedAt",
		where: { and: [{ _status: { equals: "published" } }, where] },
		select: { title: true, slug: true, cover: true, series: true },
		...asSite,
	});
	return docs;
}
type Title = Awaited<ReturnType<typeof titles>>[number];

const entry = (locale: Locale, post: Post) => ({
	href: localePath(locale, `/posts/${post.slug}`),
	title: post.title,
	summary: post.excerpt || undefined,
	date: dateOf(post.publishedAt),
	image: picture(post.cover),
	readingTime: getReadingTime(toPortable(post.content)),
});

const oldestFirst = <T>(list: T[]) => list.toReversed();

const card = (locale: Locale, series: Series, list: Title[]) => ({
	title: series.name,
	href: localePath(locale, `/series/${series.slug}`),
	description: series.description ?? undefined,
	image: picture(series.cover),
	parts: oldestFirst(list).map((post) => ({
		title: partTitle(series.name, post.title),
		href: localePath(locale, `/posts/${post.slug}`),
	})),
});

/** Every series with something in it, in the order they are dragged into in the admin. */
async function seriesCards(locale: Locale) {
	const payload = await cms();
	const [{ docs }, all] = await Promise.all([
		payload.find({
			collection: "series",
			locale,
			depth: 1,
			pagination: false,
			sort: "_order",
			joins: false,
			...asSite,
		}),
		titles(locale, { series: { exists: true } }),
	]);
	return docs
		.filter(({ name }) => name)
		.map((series) =>
			card(
				locale,
				series,
				all.filter((post) => isDoc(post.series) && post.series.id === series.id),
			),
		)
		.filter(({ parts }) => parts.length > 0);
}

/** The lists whose words are entries of Pages, by the name of the entry. */
const LISTS: Record<string, string | undefined> = {
	posts: "/posts",
	notes: "/notes",
	series: "/series",
};

/** The words of a list, from the entry of Pages with its name (`page-intro.ts` does it for EmDash). */
async function intro(
	slug: string,
	locale: Locale,
	words: { title: string; description?: string; meta: string },
) {
	const payload = await cms();
	const { docs } = await payload.find({
		collection: "pages",
		locale,
		limit: 1,
		where: { and: [{ slug: { equals: slug } }, { _status: { equals: "published" } }] },
		...asSite,
	});
	const own = docs.at(0);
	const text = plain(toPortable(own?.content));
	return {
		title: own?.title || words.title,
		// An entry without text is a list without an introduction.
		description: own ? text : words.description,
		/** For search engines, which want a sentence in any case. */
		meta: text || words.meta,
	};
}

async function notes(locale: Locale, limit = 0) {
	const payload = await cms();
	const { docs } = await payload.find({
		collection: "notes",
		locale,
		depth: 1,
		limit,
		pagination: false,
		sort: "-publishedAt",
		where: { _status: { equals: "published" } },
		...asSite,
	});
	const list = await Promise.all(
		docs.map(async (note) => ({
			id: String(note.id),
			date: dateOf(note.publishedAt),
			content: await textOf(note.content, locale),
		})),
	);
	// A note is its text: one without any is only a date.
	return list.filter(({ content }) => content.length > 0);
}

export async function home(locale: Locale) {
	const [shell, list, series, newest, about] = await Promise.all([
		frame(locale),
		posts(locale, {}, 5),
		seriesCards(locale),
		notes(locale, 7),
		find("pages", "about", locale, false),
	]);
	return {
		...shell,
		hasAbout: !!about,
		posts: list.map((post) => entry(locale, post)),
		series: series.slice(0, 2),
		said: saidIn(newest[0]?.content ?? []),
		thoughts: newest.map(({ id, date, content }) => ({
			id,
			date,
			look: lookOf(content),
			...prepareThought(content, locale),
		})),
	};
}

export async function postList(locale: Locale) {
	const [shell, words, list] = await Promise.all([
		frame(locale),
		intro("posts", locale, {
			title: pageStrings[locale].posts.title,
			meta: pageStrings[locale].posts.description,
		}),
		posts(locale),
	]);
	return { ...shell, intro: words, posts: list.map((post) => entry(locale, post)) };
}

export async function noteList(locale: Locale) {
	const [shell, words, list] = await Promise.all([
		frame(locale),
		intro("notes", locale, pageStrings[locale].notes),
		notes(locale),
	]);
	return {
		...shell,
		intro: words,
		notes: list.map((note) => ({ ...note, look: lookOf(note.content) })),
	};
}

export async function seriesList(locale: Locale) {
	const [shell, words, series] = await Promise.all([
		frame(locale),
		intro("series", locale, pageStrings[locale].series.list),
		seriesCards(locale),
	]);
	return { ...shell, intro: words, series };
}

export async function seriesPage(locale: Locale, slug: string) {
	const payload = await cms();
	const inLanguage = async (language: Locale) => {
		const { docs } = await payload.find({
			collection: "series",
			locale: language,
			depth: 1,
			limit: 1,
			joins: false,
			where: { slug: { equals: slug } },
			...asSite,
		});
		return docs.at(0);
	};
	const [shell, series, other] = await Promise.all([
		frame(locale),
		inLanguage(locale),
		inLanguage(otherLocale(locale)),
	]);
	if (!series?.name) {
		return other?.name ? { redirect: localePath(otherLocale(locale), `/series/${slug}`) } : null;
	}
	const list = oldestFirst(await posts(locale, { series: { equals: series.id } }));
	return {
		...shell,
		slug,
		translated: !!other?.name,
		title: series.name,
		description: series.description || undefined,
		image: picture(series.cover),
		parts: list.map((post) => ({
			...entry(locale, post),
			title: partTitle(series.name, post.title),
		})),
	};
}

/**
 * An entry by its address. A draft is only found for somebody signed in, on a preview: without the
 * query the page is what a visitor gets, so that it could be cached.
 */
async function find<C extends "pages" | "posts">(
	collection: C,
	slug: string,
	locale: Locale,
	isPreview: boolean,
) {
	const payload = await cms();
	const { user } = isPreview
		? await payload.auth({ headers: getRequest().headers })
		: { user: null };
	const { docs } = await payload.find({
		collection,
		locale,
		depth: 1,
		limit: 1,
		draft: !!user,
		where: {
			and: [{ slug: { equals: slug } }, ...(user ? [] : [{ _status: { equals: "published" } }])],
		},
		...asSite,
	});
	return docs.at(0);
}

/** Whether an entry can be read in the other language, for the switch and for `hreflang`. */
async function isTranslated(collection: "pages" | "posts", slug: string, locale: Locale) {
	return !!(await find(collection, slug, otherLocale(locale), false));
}

export async function postPage(locale: Locale, slug: string, isPreview: boolean) {
	const [shell, post, all, translated] = await Promise.all([
		frame(locale),
		find("posts", slug, locale, isPreview),
		titles(locale),
		isTranslated("posts", slug, locale),
	]);
	if (!post) {
		// No translation: the page is the original's, at its own address.
		return translated ? { redirect: localePath(otherLocale(locale), `/posts/${slug}`) } : null;
	}
	const content = await textOf(post.content, locale);
	const series = isDoc(post.series) ? post.series : null;
	const parts = series
		? oldestFirst(all.filter((p) => isDoc(p.series) && p.series.id === series.id))
		: [];
	const part = parts.findIndex(({ id }) => id === post.id);
	const at = all.findIndex(({ id }) => id === post.id);
	const near = (other: Title | undefined) =>
		other
			? {
					label: other.title,
					href: localePath(locale, `/posts/${other.slug}`),
					image: picture(other.cover),
				}
			: null;
	const seriesLink = series && {
		label: series.name,
		href: localePath(locale, `/series/${series.slug}`),
	};
	return {
		...shell,
		slug,
		translated,
		title: titleOf(locale, post.title),
		excerpt: post.excerpt || undefined,
		description: post.excerpt || snippetLine(plain(content), 160),
		image: picture(post.cover),
		content,
		isDraft: post._status !== "published",
		tags: (post.tags ?? []).filter(isDoc).flatMap(({ name }) => (name ? [name] : [])),
		meta: {
			bylines: [],
			date: formatDate(dateOf(post.publishedAt), locale) || null,
			dateTime: post.publishedAt ?? null,
			readingTime: getReadingTime(content),
			series:
				seriesLink && part !== -1 ? { ...seriesLink, part: part + 1, total: parts.length } : null,
		},
		series:
			seriesLink && parts.length > 1
				? {
						...seriesLink,
						parts: parts.map((p) => ({
							title: p.title,
							href: localePath(locale, `/posts/${p.slug}`),
							isCurrent: p.id === post.id,
						})),
					}
				: null,
		prev: at === -1 ? null : near(all[at + 1]),
		next: at < 1 ? null : near(all[at - 1]),
	};
}

export async function staticPage(locale: Locale, slug: string, isPreview: boolean) {
	const list = LISTS[slug];
	if (list && !isPreview) {
		// Its words are those of a list, and shown there.
		return { redirect: localePath(locale, list) };
	}
	const [shell, page, translated] = await Promise.all([
		frame(locale),
		find("pages", slug, locale, isPreview),
		isTranslated("pages", slug, locale),
	]);
	if (!page) {
		return translated ? { redirect: localePath(otherLocale(locale), `/pages/${slug}`) } : null;
	}
	const content = await textOf(page.content, locale);
	return {
		...shell,
		title: titleOf(locale, page.title),
		isDraft: page._status !== "published",
		description: snippetLine(plain(content), 160),
		content,
		translated,
	};
}
