import { DEFAULT_LOCALE, LOCALES } from "../src/i18n/locale";

/**
 * Every page, and the spaces in Inkstone that something on it comes from. When one of them says
 * that something has changed, everything with its name goes (`src/pages/api/inkstone.ts`).
 */
const PAGES: Record<string, string[]> = {
	"/": ["blog", "notes"],
	"/posts": ["blog"],
	"/posts/[slug]": ["blog"],
	"/series": ["blog"],
	"/series/[slug]": ["blog"],
	"/category/[slug]": ["blog"],
	"/tag/[slug]": ["blog"],
	"/archive": ["blog"],
	// The introductions of lists are pages of the blog.
	"/notes": ["notes", "blog"],
	"/notes/[slug]": ["notes"],
	"/posts/[slug].md": ["blog"],
	"/pages/[slug].md": ["blog"],
	"/docs/[slug].md": ["docs"],
	"/docs": ["docs", "blog"],
	"/docs/[slug]": ["docs"],
	"/pages/[slug]": ["blog"],
	"/search": ["blog"],
	"/search.json": ["blog", "notes", "docs"],
	"/rss.xml": ["blog"],
	"/og/site.jpg": ["blog"],
	"/og/link.webp": ["blog", "notes", "docs"],
	"/og/[collection]/[slug].jpg": ["blog", "docs"],
};
/** A post of another site: that says nothing when it changes, or was only not to be reached. */
const POST = "/embed/post";
/** One for both languages. */
const FOR_BOTH = {
	[POST]: ["blog", "notes", "docs"],
	"/sitemap.xml": ["blog", "docs"],
	"/llms.txt": ["blog", "docs"],
};

const HOUR = 3600;
const DAY = 24 * HOUR;

/**
 * How long Cloudflare may answer for a page without running the Worker. Inkstone clears a page as
 * soon as something on it is published, so the day only limits how long a missed clearing can last.
 * Drafts are not in here: nobody may keep them.
 */
export const routeRules = Object.fromEntries(
	LOCALES.flatMap((locale) =>
		Object.entries({ ...PAGES, ...(locale === DEFAULT_LOCALE && FOR_BOTH) }).map(
			([route, tags]) => {
				const path = locale === DEFAULT_LOCALE ? route : `/${locale}${route}`.replace(/\/$/u, "");
				return [
					path,
					{ maxAge: route === POST ? HOUR : DAY, swr: 7 * DAY, tags: [...tags, "all"] },
				];
			},
		),
	),
);
