import type { APIRoute } from "astro";
import { decodeSlug, getEmDashEntry, getSiteSettingsWithCacheHint } from "emdash";

import { toLocale } from "../../../i18n/locale";
import { pageStrings } from "../../../i18n/page";
import { formatDate } from "../../../ui/format";
import { shareImage } from "../../../utils/share-image";
import { resolveBlogSiteIdentity } from "../../../utils/site-identity";
import { hasPages } from "../../../utils/translations";

/** The share card of an entry: its title, its picture and, for writing, its date. */
export const GET: APIRoute = async ({ params, url, currentLocale, cache }) => {
	const locale = toLocale(currentLocale);
	const { collection } = params;
	const slug = decodeSlug(params.slug);
	if (!slug || !hasPages(collection)) {
		return new Response(null, { status: 404 });
	}
	const [{ entry, cacheHint, fallbackLocale }, { data: settings, cacheHint: settingsHint }] =
		await Promise.all([
			getEmDashEntry(collection, slug, { locale }),
			getSiteSettingsWithCacheHint(),
		]);
	if (!entry || fallbackLocale) {
		return new Response(null, { status: 404 });
	}
	if (cache.enabled) {
		cache.set(cacheHint);
		cache.set(settingsHint);
	}
	const { data } = entry;
	return shareImage(
		{
			title: data.title || pageStrings[locale].untitled,
			site: resolveBlogSiteIdentity(settings, locale).siteTitle,
			date: collection === "posts" ? formatDate(data.publishedAt, locale) : undefined,
		},
		url.origin,
		"featured_image" in data ? data.featured_image : undefined,
	);
};
