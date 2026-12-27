import type { APIRoute } from "astro";
import { escapeUTF8 } from "entities";

import { localePath, LOCALES, otherLocale } from "../i18n/locale";
import { entryPath, type Collection } from "../inkstone/addresses";
import { entriesIn, type Entry } from "../inkstone/entries";
import { listOf } from "../inkstone/source";
import { ownPages } from "../inkstone/terms";

/** Pages that are there in both languages, whatever is published. */
const LISTS = ["/", "/posts", "/notes", "/series", "/docs", "/archive"];

/**
 * Every page for search engines, both languages in one file. Astro's own integration for this knows
 * the pages that exist when the site is built, and here they are published at any time.
 */
export const GET: APIRoute = async ({ url: { origin } }) => {
	const [blog, docs] = await Promise.all([listOf("blog"), listOf("docs")]);
	const entry = (path: string, other?: string, updatedAt?: Date) => {
		// Both languages name each other, and the default one stands for all the rest.
		const [zh, en] = path.startsWith("/zh") ? [path, other] : [other, path];
		const all = en && zh ? { en, zh, "x-default": en } : {};
		return [
			"  <url>",
			`    <loc>${escapeUTF8(origin + path)}</loc>`,
			updatedAt && `    <lastmod>${updatedAt.toISOString()}</lastmod>`,
			...Object.entries(all).map(
				([lang, p]) =>
					`    <xhtml:link rel="alternate" hreflang="${lang}" href="${escapeUTF8(origin + p)}" />`,
			),
			"  </url>",
		]
			.filter(Boolean)
			.join("\n");
	};
	const urls = LOCALES.flatMap((locale) => {
		const other = otherLocale(locale);
		const of = (collection: Collection, entries: Entry[]) =>
			entries
				.filter(({ noindex, canonical }) => !noindex && !canonical)
				.map((e) =>
					entry(
						entryPath(locale, collection, e),
						e.isTranslated ? entryPath(other, collection, e) : undefined,
						e.updatedAt,
					),
				);
		return [
			LISTS.map((path) => entry(localePath(locale, path), localePath(other, path))),
			of("posts", entriesIn(blog, locale)),
			of("docs", entriesIn(docs, locale)),
			of("pages", ownPages(blog, locale)),
		].flat();
	});
	return new Response(
		`<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">
${urls.join("\n")}
</urlset>
`,
		{ headers: { "Content-Type": "application/xml; charset=utf-8" } },
	);
};
