import type { Locale } from "./i18n/locale";

/**
 * What the site shows before the CMS has any settings, and its footer credit. Everything else a
 * fork changes is elsewhere: the Cloudflare names are in `cloudflare.config.ts` (and the package
 * name in `package.json` must match the Worker name; `tests/unit/site-config.test.ts` checks it),
 * the content and menus are in `seed/seed.json` and the admin, the look is in `src/ui/theme/`.
 */
export interface SiteCredit {
	label: string;
	href: string;
}

export interface SiteConfig {
	/** Shown when the CMS has no site settings yet (a fresh database before seeding). */
	fallbackTitle: string;
	fallbackTagline: string;
	/**
	 * Title and tagline in the other languages, for a CMS that has none: its settings hold them once,
	 * and the sentence of another language is its page "home" (src/utils/page-intro.ts). What is left
	 * out here is taken from the settings. The title is left out: the site has one name in every
	 * language.
	 */
	translations: Partial<Record<Locale, { title?: string; tagline?: string }>>;
	/** The footer link. Set to `null` to remove it. */
	credit: SiteCredit | null;
}

export const siteConfig: SiteConfig = {
	fallbackTitle: "Mark’s Blog",
	fallbackTagline: "Thoughts, stories, and ideas.",
	translations: { zh: { tagline: "关于为 Web 做设计和开发的一些想法" } },
	credit: { label: "Built with EmDash", href: "https://emdashcms.com" },
};
