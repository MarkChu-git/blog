import { extractPlainText, getEmDashEntry } from "emdash";

import { localePath, type Locale } from "../i18n/locale";
import { pageStrings } from "../i18n/page";

/** The pages whose words are entries of Pages, by the slug of the entry. */
const INTRO_PAGES = {
	home: "/",
	posts: "/posts",
	notes: "/notes",
	series: "/series",
	docs: "/docs",
} as const;

type IntroPage = keyof typeof INTRO_PAGES;

const WORDS = {
	posts: ({ posts }) => ({ title: posts.title, meta: posts.description }),
	notes: ({ notes }) => notes,
	series: ({ series }) => series.list,
	docs: ({ docs }) => docs,
} satisfies Record<
	Exclude<IntroPage, "home">,
	(t: (typeof pageStrings)[Locale]) => { title: string; description?: string; meta: string }
>;

/**
 * The entry of Pages (in the admin) that holds the words of a page which is a list, or the sentence
 * on the home page. EmDash has no setting for either, and its tagline exists in one language only.
 */
async function introEntry(page: IntroPage, locale: Locale) {
	const { entry, fallbackLocale, cacheHint } = await getEmDashEntry("pages", page, { locale });
	// The words of the other language are no use here: those in the code are in the right one.
	const own = fallbackLocale ? null : entry;
	const text = extractPlainText(own?.data.content ?? [])
		.replaceAll(/\s+/gu, " ")
		.trim();
	return { own, text, cacheHint };
}

/** Title and introduction of a list: what Pages says, or else the words that come with the site. */
export async function pageIntro(page: Exclude<IntroPage, "home">, locale: Locale) {
	const { own, text, cacheHint } = await introEntry(page, locale);
	const words: { title: string; description?: string; meta: string } = WORDS[page](
		pageStrings[locale],
	);
	return {
		title: own?.data.title ?? words.title,
		// An entry without text is a list without an introduction.
		description: own ? text : words.description,
		/** For search engines, which want a sentence in any case. */
		meta: text || words.meta,
		titleEditProps: own?.edit.title,
		cacheHint,
	};
}

/** The sentence under the site's name, where Pages has one in this language. */
export async function homeSentence(locale: Locale) {
	const { text, cacheHint } = await introEntry("home", locale);
	return { text, cacheHint };
}

/** Where the words of an entry of Pages are shown, if that is not a page of its own. */
export function introPath(locale: Locale, slug: string): string | undefined {
	const found = Object.entries(INTRO_PAGES).find(([page]) => page === slug);
	return found && localePath(locale, found[1]);
}
