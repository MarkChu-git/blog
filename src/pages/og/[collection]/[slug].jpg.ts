import type { APIRoute } from "astro";

import { shareImage } from "../../../features/share/draw";
import { toLocale } from "../../../i18n/locale";
import { findEntry, hasPages, notFound } from "../../../inkstone/addresses";
import { siteConfig } from "../../../site.config";
import { formatDate } from "../../../ui/format";

/** The share card of an entry: its title, its picture and, for writing, its date. */
export const GET: APIRoute = async ({ params: { collection, slug }, url, currentLocale }) => {
	const locale = toLocale(currentLocale);
	const found = hasPages(collection) ? await findEntry(collection, slug, locale) : null;
	if (!found || found.elsewhere !== undefined) {
		return notFound();
	}
	const { title, publishedAt, cover } = found.entry;
	return shareImage(
		{
			title,
			site: siteConfig.title,
			date: collection === "posts" ? formatDate(publishedAt, locale) : undefined,
		},
		url.origin,
		cover?.src,
	);
};
