import type { APIRoute } from "astro";

import { localePath, otherLocale, toLocale } from "../../i18n/locale";
import { notePath } from "../../inkstone/addresses";
import { read } from "../../inkstone/entries";
import { oneOf } from "../../inkstone/source";

/** The address of a note in Inkstone, which leads to its place among the others. */
export const GET: APIRoute = async ({ params, url, currentLocale, redirect, rewrite }) => {
	const locale = toLocale(currentLocale);
	const note = await oneOf("notes", params.slug ?? "");
	return note
		? redirect(notePath(read(note, locale) ? locale : otherLocale(locale), note, url.search))
		: // Astro draws its 404 page for a page that is missing, and not for an endpoint.
			rewrite(localePath(locale, "/404"));
};
