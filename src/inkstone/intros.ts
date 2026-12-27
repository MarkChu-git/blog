import { localePath, type Locale } from "../i18n/locale";

/** The pages of the blog that hold the words of a list, or the sentence on the home page. */
export const INTRO_PAGES = {
	home: "/",
	posts: "/posts",
	notes: "/notes",
	series: "/series",
	docs: "/docs",
} as const;

/** Where the words of such a page are shown, as it is no page of its own. */
export function introPath(locale: Locale, slug: string): string | undefined {
	const found = Object.entries(INTRO_PAGES).find(([page]) => page === slug);
	return found && localePath(locale, found[1]);
}
