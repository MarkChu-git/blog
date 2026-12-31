import { indexOf } from "@tuuhub/inkstone/markdown/page";
import type { APIRoute } from "astro";

import { LOCALES, type Locale } from "../i18n/locale";
import { pageStrings } from "../i18n/page";
import { entryPath, markdownPath, type Collection } from "../inkstone/addresses";
import { entriesIn, type Entry } from "../inkstone/entries";
import { cleanTextsOf } from "../inkstone/source";
import { ownPages } from "../inkstone/terms";
import { siteConfig } from "../site.config";

/** All there is to read, for agents, each where its Markdown is (https://llmstxt.org). */
export const GET: APIRoute = async ({ url: { origin } }) => {
	const [blog, docs] = await Promise.all([cleanTextsOf("blog"), cleanTextsOf("docs")]);
	const parts = LOCALES.flatMap((locale: Locale) => {
		const { posts, docs: guides, pages } = pageStrings[locale];
		const part = (title: string, collection: Collection, entries: Entry[]) => ({
			title,
			pages: entries
				.filter(({ hasMarkdown, noindex }) => hasMarkdown && !noindex)
				.map((entry) => ({
					title: entry.title,
					url: origin + markdownPath(entryPath(locale, collection, entry)),
					description: entry.description,
				})),
		});
		return [
			part(posts.title, "posts", entriesIn(blog, locale)),
			part(guides.title, "docs", entriesIn(docs, locale)),
			part(pages, "pages", ownPages(blog, locale)),
		];
	});
	return new Response(indexOf({ title: siteConfig.title, parts }), {
		headers: { "Content-Type": "text/plain; charset=utf-8" },
	});
};
