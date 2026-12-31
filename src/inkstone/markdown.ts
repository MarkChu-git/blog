import type { APIRoute } from "astro";

import { toLocale } from "../i18n/locale";
import { COLLECTIONS, findEntry, markdownPath, notFound, type Collection } from "./addresses";
import { markdownOf } from "./source";

/**
 * An entry as Markdown, at the address of its page with `.md` at the end: for agents that read for
 * somebody. It is Inkstone's own, and a 404 where it is switched off there.
 */
export const markdownFor =
	(collection: Collection): APIRoute =>
	async ({ params: { slug }, currentLocale, redirect }) => {
		const locale = toLocale(currentLocale);
		const found = await findEntry(collection, slug, locale);
		if (!found) {
			return notFound();
		}
		return found.elsewhere === undefined
			? markdownOf(COLLECTIONS[collection].space, found.entry.slug, found.entry.lang)
			: redirect(markdownPath(found.elsewhere), found.status);
	};
