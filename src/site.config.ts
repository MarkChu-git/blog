import type { Locale } from "./i18n/locale";

/**
 * What the site is called and what is around its pages. Everything else a fork changes is
 * elsewhere: the Cloudflare names are in `cloudflare.config.ts` (and the package name in
 * `package.json` must match the Worker name; `tests/unit/site-config.test.ts` checks it), what is
 * written is in Inkstone, the look is in `src/ui/theme/`.
 */
export interface SiteConfig {
	/** The same in every language. */
	title: string;
	/** The sentence under the title, unless Inkstone has a page `home` that says another. */
	tagline: Record<Locale, string>;
	/** Addresses of the menu, in order. Their names are in `src/i18n/page.ts`, `menu`. */
	menu: string[];
	/** The footer link. Set to `null` to remove it. */
	credit: { label: string; href: string } | null;
	/** Where the Inkstone is that the site is written in. `INKSTONE_URL` says another for a build. */
	inkstone: string;
}

export const siteConfig: SiteConfig = {
	title: "Mark’s Blog",
	tagline: { en: "Good enough isn’t.", zh: "够好，还不够。" },
	menu: ["/posts", "/notes", "/series", "/pages/about"],
	credit: { label: "Written in Inkstone", href: "https://inkstone.tuuhub.com" },
	inkstone: "https://write.markos.cat",
};
