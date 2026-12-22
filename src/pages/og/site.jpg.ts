import type { APIRoute } from "astro";
import { getSiteSettingsWithCacheHint } from "emdash";

import { toLocale } from "../../i18n/locale";
import { shareImage } from "../../utils/share-image";
import { resolveBlogSiteIdentity } from "../../utils/site-identity";

/** The share card of the site: the home page, and every page that is no entry of its own. */
export const GET: APIRoute = async ({ url, currentLocale, cache }) => {
	const { data: settings, cacheHint } = await getSiteSettingsWithCacheHint();
	if (cache.enabled) {
		cache.set(cacheHint);
	}
	const { siteTitle, siteTagline } = resolveBlogSiteIdentity(settings, toLocale(currentLocale));
	return shareImage({ title: siteTitle, line: siteTagline }, url.origin);
};
