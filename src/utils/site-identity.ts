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
