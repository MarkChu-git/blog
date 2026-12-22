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
	/** The footer link. Set to `null` to remove it. */
	credit: SiteCredit | null;
}

export const siteConfig: SiteConfig = {
	fallbackTitle: "Mark’s Blog",
	fallbackTagline: "Thoughts, stories, and ideas.",
	credit: { label: "Built with EmDash", href: "https://emdashcms.com" },
};
