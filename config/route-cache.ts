import { DEFAULT_LOCALE, LOCALES } from "../src/i18n/locale";

/** What names an entry in the cache: collections, and EmDash's own names for the rest of a page. */
const taxonomy = (name: string) => `emdash:taxonomy:${name}`;

/** Every page, and what is on it besides the menu and the settings (Base.astro adds those). */
const PAGES: Record<string, string[]> = {
	"/": ["posts", "notes", "pages", "series_covers", taxonomy("series")],
	"/posts": ["posts", "pages"],
	"/posts/[slug]": ["posts", taxonomy("tag"), taxonomy("series")],
	"/series": ["posts", "pages", "series_covers", taxonomy("series")],
	"/series/[slug]": ["posts", "series_covers", taxonomy("series")],
	"/category/[slug]": ["posts", taxonomy("category")],
	"/tag/[slug]": ["posts", taxonomy("tag")],
	"/archive": ["posts"],
	"/notes": ["notes", "pages"],
	"/projects": ["projects"],
	"/projects/[slug]": ["projects"],
	"/docs": ["docs", "pages", taxonomy("section")],
	"/docs/[slug]": ["docs", taxonomy("section")],
	"/pages/[slug]": ["pages"],
	"/search": ["posts", "notes", "projects", "pages", "docs"],
	"/rss.xml": ["posts", "pages", "emdash:settings"],
	"/og/site.jpg": ["pages", "emdash:settings"],
	"/og/[collection]/[slug].jpg": ["posts", "projects", "docs", "pages", "emdash:settings"],
};
/** What the palette asks on the Chinese pages. */
const CHINESE_ONLY = { "/search.json": PAGES["/search"] };

const DAY = 86_400;

/**
 * How long Cloudflare may answer for a page without running the Worker. EmDash clears an entry by
 * its tags as soon as something on it is published, renamed or moderated, so the day only limits
 * how long a missed clearing can last. What is rendered for someone signed in, or from a preview
 * link, never gets into the cache; EmDash sees to that. The tag `all` clears everything at once
 * (admin, Settings, Cache).
 */
export const routeRules = Object.fromEntries(
	LOCALES.flatMap((locale) =>
		Object.entries({ ...PAGES, ...(locale === "zh" && CHINESE_ONLY) }).map(([route, tags]) => {
			const path = locale === DEFAULT_LOCALE ? route : `/${locale}${route}`.replace(/\/$/u, "");
			return [path, { maxAge: DAY, swr: 7 * DAY, tags: [...tags, "all"] }];
		}),
	),
);
