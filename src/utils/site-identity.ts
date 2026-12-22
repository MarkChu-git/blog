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

export function resolveBlogSiteIdentity(settings?: BlogSiteIdentitySettings) {
	return {
		siteTitle: settings?.title ?? siteConfig.fallbackTitle,
		siteTagline: settings?.tagline ?? siteConfig.fallbackTagline,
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
