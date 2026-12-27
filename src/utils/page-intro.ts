import type { Locale } from "../i18n/locale";
import { pageStrings } from "../i18n/page";
import { read } from "../inkstone/entries";
import { parse, plainText } from "../inkstone/html";
import type { INTRO_PAGES } from "../inkstone/intros";
import { oneOf } from "../inkstone/source";
import { siteConfig } from "../site.config";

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
 * The page in Inkstone that holds the words of one which is a list, or the sentence on the home
 * page. Written in the other language only it is no use here: the words in the code are in this
 * one.
 */
async function introOf(page: IntroPage, locale: Locale) {
	const post = await oneOf("blog", page);
	const own = post?.visibility === "page" ? read(post, locale) : undefined;
	return { own, text: own ? plainText(parse(own.html)) : "" };
}

export interface PageIntro {
	title: string;
	description?: string;
	/** For search engines, which want a sentence in any case. */
	meta: string;
	/** Which version of the words this is, for Inkstone to see. */
	releases: string[];
}

/** Title and introduction of a list: what Inkstone says, or else the words that come with the site. */
export async function pageIntro(
	page: Exclude<IntroPage, "home">,
	locale: Locale,
): Promise<PageIntro> {
	const { own, text } = await introOf(page, locale);
	const words: { title: string; description?: string; meta: string } = WORDS[page](
		pageStrings[locale],
	);
	return {
		title: own?.title ?? words.title,
		description: own ? text : words.description,
		meta: text || words.meta,
		releases: own ? [own.release] : [],
	};
}

/** The sentence under the site's name. */
export async function homeSentence(locale: Locale) {
	const { own, text } = await introOf("home", locale);
	return { text: text || siteConfig.tagline[locale], releases: own ? [own.release] : [] };
}
