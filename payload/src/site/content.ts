/** What the pages show, read through Payload's Local API. Runs on the server only. */
import config from "@payload-config";
import { getRequest } from "@tanstack/react-start/server";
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
async function textOf(content: unknown): Promise<PortableBlock[]> {
	const blocks = toPortable(content);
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
async function frame(locale: Locale) {
	const payload = await cms();
	const settings = await payload.findGlobal({ slug: "settings", locale });
	const words = siteConfig.translations[locale];
	return {
		locale,
		siteTitle: settings.title || siteConfig.fallbackTitle,
		tagline: settings.tagline ?? words?.tagline ?? siteConfig.fallbackTagline,
		menu: (settings.menu ?? []).map(({ label, url }) => ({ label, url: localePath(locale, url) })),
	};
}

/** Posts published in this language, without their neighbours' whole texts. */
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
	});
	return docs;
}

const entry = (locale: Locale, post: Post) => ({
	href: localePath(locale, `/posts/${post.slug}`),
	title: post.title,
	summary: post.excerpt ?? undefined,
	date: dateOf(post.publishedAt),
	image: picture(post.cover),
	readingTime: getReadingTime(toPortable(post.content)),
});

const oldestFirst = (list: Post[]) => list.toReversed();

const card = (locale: Locale, series: Series, list: Post[]) => ({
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
		payload.find({ collection: "series", locale, depth: 1, pagination: false, sort: "_order" }),
		posts(locale, { series: { exists: true } }),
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

/** The words of a list, from the entry of Pages with its name (`page-intro.ts` does it for EmDash). */
async function intro(slug: string, locale: Locale, words: { title: string; description?: string }) {
	const payload = await cms();
	const { docs } = await payload.find({
		collection: "pages",
		locale,
		limit: 1,
		where: { and: [{ slug: { equals: slug } }, { _status: { equals: "published" } }] },
	});
	const own = docs.at(0);
	return own
		? { title: own.title, description: plain(toPortable(own.content)) }
		: { title: words.title, description: words.description };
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
	});
	return Promise.all(
		docs.map(async (note) => ({
			id: String(note.id),
			date: dateOf(note.publishedAt),
			content: await textOf(note.content),
		})),
	);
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
		thoughts: newest
			.map(({ id, date, content }) => ({
				id,
				date,
				look: lookOf(content),
				...prepareThought(content, locale),
			}))
			.filter(({ content }) => content.length > 0),
	};
}

export async function postList(locale: Locale) {
	const [shell, words, list] = await Promise.all([
		frame(locale),
		intro("posts", locale, pageStrings[locale].posts),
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
	const [shell, { docs }] = await Promise.all([
		frame(locale),
		payload.find({
			collection: "series",
			locale,
			depth: 1,
			limit: 1,
			where: { slug: { equals: slug } },
		}),
	]);
	const series = docs.at(0);
	if (!series?.name) {
		return null;
	}
	const list = oldestFirst(await posts(locale, { series: { equals: series.id } }));
	return {
		...shell,
		slug,
		title: series.name,
		description: series.description ?? undefined,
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
		user,
		where: {
			and: [{ slug: { equals: slug } }, ...(user ? [] : [{ _status: { equals: "published" } }])],
		},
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
		posts(locale),
		isTranslated("posts", slug, locale),
	]);
	if (!post) {
		// No translation: the page is the original's, at its own address.
		return translated ? { redirect: localePath(otherLocale(locale), `/posts/${slug}`) } : null;
	}
	const content = await textOf(post.content);
	const series = isDoc(post.series) ? post.series : null;
	const parts = series
		? oldestFirst(all.filter((p) => isDoc(p.series) && p.series.id === series.id))
		: [];
	const part = parts.findIndex(({ id }) => id === post.id);
	const at = all.findIndex(({ id }) => id === post.id);
	const near = (other: Post | undefined) =>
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
		title: post.title,
		excerpt: post.excerpt ?? undefined,
		description: post.excerpt ?? snippetLine(plain(content), 160),
		image: picture(post.cover),
		content,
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
	const [shell, page, translated] = await Promise.all([
		frame(locale),
		find("pages", slug, locale, isPreview),
		isTranslated("pages", slug, locale),
	]);
	if (!page) {
		return translated ? { redirect: localePath(otherLocale(locale), `/pages/${slug}`) } : null;
	}
	const content = await textOf(page.content);
	return {
		...shell,
		title: page.title,
		description: snippetLine(plain(content), 160),
		content,
		translated,
	};
}
