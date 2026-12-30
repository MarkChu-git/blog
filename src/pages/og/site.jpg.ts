import type { APIRoute } from "astro";

import { shareImage } from "../../features/share/draw";
import { toLocale } from "../../i18n/locale";
import { siteConfig } from "../../site.config";
import { homeSentence } from "../../utils/page-intro";

/** The share card of the site: the home page, and every page that is no entry of its own. */
export const GET: APIRoute = async ({ url, currentLocale }) => {
	const { text } = await homeSentence(toLocale(currentLocale));
	return shareImage({ title: siteConfig.title, line: text }, url.origin);
};
