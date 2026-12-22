import type { APIRoute } from "astro";
import { getSiteSettingsWithCacheHint } from "emdash";

import { toLocale } from "../../i18n/locale";
import { shareImage } from "../../ui/share/draw";
import { homeSentence } from "../../utils/page-intro";
import { resolveBlogSiteIdentity } from "../../utils/site-identity";

/** The share card of the site: the home page, and every page that is no entry of its own. */
export const GET: APIRoute = async ({ url, currentLocale, cache }) => {
	const locale = toLocale(currentLocale);
	const [{ data: settings, cacheHint }, sentence] = await Promise.all([
		getSiteSettingsWithCacheHint(),
		homeSentence(locale),
	]);
	if (cache.enabled) {
		cache.set(cacheHint);
		cache.set(sentence.cacheHint);
	}
	const { siteTitle, siteTagline } = resolveBlogSiteIdentity(settings, locale);
	return shareImage({ title: siteTitle, line: sentence.text || siteTagline }, url.origin);
};
