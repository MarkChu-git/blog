import { DEFAULT_LOCALE, type Locale } from "../i18n/locale";
import { siteConfig } from "../site.config";

/** Resolved media reference from getSiteSettings() */
export interface MediaReference {
	mediaId: string;
	alt?: string;
	url?: string;
}

export interface BlogSiteIdentitySettings {
	title?: string;
	tagline?: string;
	logo?: MediaReference;
	favicon?: MediaReference;
}

/** The site's names. The CMS keeps one set of them; other languages have theirs in the config. */
export function resolveBlogSiteIdentity(
	settings?: BlogSiteIdentitySettings,
	locale: Locale = DEFAULT_LOCALE,
) {
	const translated = siteConfig.translations[locale];
	return {
		siteTitle: translated?.title ?? settings?.title ?? siteConfig.fallbackTitle,
		siteTagline: translated?.tagline ?? settings?.tagline ?? siteConfig.fallbackTagline,
		siteLogo: settings?.logo?.url ? settings.logo : null,
	};
}

/**
 * The text of the browser tab: the page, then the site. `getSeoMeta` has already added the site to
 * the titles it makes (after a "|"). Only a whole match counts, since a short site name can be part
 * of a word in the title.
 */
export function documentTitle(title: string, siteTitle: string): string {
	return title === siteTitle || title.endsWith(` | ${siteTitle}`)
		? title
		: `${title} — ${siteTitle}`;
}
