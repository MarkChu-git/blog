import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";

import { parse } from "yaml";

import { LOCALES, type Locale } from "../../src/i18n/locale";

/** The texts of `demo/`, as `scripts/demo.ts` puts them into the Inkstone the tests run against. */
export const SPACES = ["posts", "pages", "notes", "docs"] as const;
export type Folder = (typeof SPACES)[number];

export interface DemoEntry {
	folder: Folder;
	slug: string;
	locale: Locale;
	title: string;
	excerpt: string;
	date?: string;
	series?: string;
	category?: string;
	tags: string[];
	cover?: string;
	order: number;
	isDraft: boolean;
	isUnlisted: boolean;
	markdown: string;
}

const ROOT = path.resolve(import.meta.dirname, "../../demo");

const words = (value: unknown) => (typeof value === "string" ? value : "");

function readEntry(folder: Folder, file: string): DemoEntry {
	const [slug, locale] = file.split(".") as [string, Locale];
	const read = (name: string) => {
		const text = readFileSync(path.join(ROOT, folder, name), "utf8");
		const [, front = "", markdown = text] = /^---\n(.*?)---\n(.*)$/su.exec(text) ?? [];
		return { front: (parse(front) ?? {}) as Record<string, unknown>, markdown: markdown.trim() };
	};
	const own = read(file);
	// What is not a word is only said once, in the English file.
	const front = { ...(locale === "en" ? {} : read(`${slug}.en.md`).front), ...own.front };
	return {
		folder,
		slug,
		locale,
		title: words(own.front.title),
		excerpt: words(own.front.excerpt),
		date: front.date as string | undefined,
		series: front.series as string | undefined,
		category: front.category as string | undefined,
		tags: (front.tags ?? []) as string[],
		cover: front.cover as string | undefined,
		order: (front.order ?? 0) as number,
		isDraft: front.draft === true,
		isUnlisted: front.unlisted === true,
		markdown: own.markdown,
	};
}

export const DEMO: DemoEntry[] = SPACES.flatMap((folder) =>
	readdirSync(path.join(ROOT, folder))
		.filter((file) => LOCALES.some((locale) => file.endsWith(`.${locale}.md`)))
		.toSorted()
		.map((file) => readEntry(folder, file)),
);

export const entriesOf = (folder: Folder, locale: Locale = "en"): DemoEntry[] =>
	DEMO.filter((entry) => entry.folder === folder && entry.locale === locale);

/** What is out, and in the lists. */
export const published = (folder: Folder, locale: Locale = "en"): DemoEntry[] =>
	entriesOf(folder, locale).filter(({ isDraft, isUnlisted }) => !isDraft && !isUnlisted);

/** What nobody may see yet. */
export const drafts = (folder: Folder): DemoEntry[] =>
	entriesOf(folder).filter(({ isDraft }) => isDraft);

export const TAGS = parse(readFileSync(path.join(ROOT, "tags.yaml"), "utf8")) as Record<
	string,
	Record<Locale, string>
>;

export type Taxonomy = "tag" | "series" | "category";

/** Which tags, series or categories have something in them, by slug and by name. */
export function termsOf(taxonomy: Taxonomy, locale: Locale = "en") {
	const posts = published("posts", locale);
	const slugs = posts.flatMap((post) => (taxonomy === "tag" ? post.tags : (post[taxonomy] ?? [])));
	const pages = entriesOf("pages", locale);
	return [...new Set(slugs)].map((slug) => ({
		slug,
		label:
			taxonomy === "tag"
				? TAGS[slug][locale]
				: (pages.find((page) => page.slug === slug)?.title ?? slug),
	}));
}

/** The pages that hold the words of a list, or describe a series or a category, and lead there. */
const elsewhere = (locale: Locale) =>
	new Set([
		"home",
		"posts",
		"notes",
		"series",
		"docs",
		...[...termsOf("series", locale), ...termsOf("category", locale)].map(({ slug }) => slug),
	]);

/** The pages that are read as pages. */
export const ownPages = (locale: Locale = "en"): DemoEntry[] =>
	published("pages", locale).filter(({ slug }) => !elsewhere(locale).has(slug));

/** Markdown as somebody reads it: without its signs. Only what the demo texts use. */
export const plain = (markdown: string): string =>
	markdown
		// What is under a player is its name, which stands somewhere else on the page.
		.replaceAll(/^:::embed.*?^:::$/gmsu, "")
		.replaceAll(/^:::.*$/gmu, "")
		.replaceAll(/^(?:#+|>|[-*]|\d+\.)\s+/gmu, "")
		.replaceAll(/!?\[([^\]]*)\]\([^)]*\)/gu, "$1")
		.replaceAll(/[*`]/gu, "")
		.replaceAll(/\s+/gu, " ")
		.trim();

/** Every public page of one language. */
export const routesIn = (locale: Locale): string[] => [
	"/",
	"/posts",
	"/notes",
	"/series",
	"/docs",
	"/search",
	"/archive",
	...ownPages(locale).map(({ slug }) => `/pages/${slug}`),
	...published("posts", locale).map(({ slug }) => `/posts/${slug}`),
	...published("docs", locale).map(({ slug }) => `/docs/${slug}`),
	...(["category", "tag", "series"] as const).flatMap((taxonomy) =>
		termsOf(taxonomy, locale).map(({ slug }) => `/${taxonomy}/${slug}`),
	),
];
