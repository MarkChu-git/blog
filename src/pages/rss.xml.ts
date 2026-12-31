import { getRssString } from "@astrojs/rss";
import type { APIRoute } from "astro";

import { DATE_LOCALE, localePath, toLocale } from "../i18n/locale";
import { entryPath } from "../inkstone/addresses";
import { entriesIn } from "../inkstone/entries";
import { htmlOf, parse, withWholeAddresses } from "../inkstone/html";
import { plainTextsOf } from "../inkstone/source";
import { siteConfig } from "../site.config";
import { homeSentence } from "../utils/page-intro";

/**
 * What XML cannot say, such as the colours of a terminal pasted into a text: one of them and no
 * reader's app opens the feed. @astrojs/rss leaves them in, and the packages for it take emoji away
 * too (xml-sanitizer) or only the first one (sanitize-xml-string).
 */
const NOT_XML = /[^\P{Cc}\t\n\r]|[\uFFFE\uFFFF]/gu;

export const GET: APIRoute = async ({ url: { origin }, currentLocale }) => {
	const locale = toLocale(currentLocale);
	const [posts, sentence] = await Promise.all([plainTextsOf("blog"), homeSentence(locale)]);

	const rss = await getRssString({
		title: siteConfig.title,
		description: sentence.text,
		site: `${origin}${localePath(locale, "/")}`,
		trailingSlash: false,
		xmlns: {
			atom: "http://www.w3.org/2005/Atom",
			// Said by @astrojs/rss itself, but not where every text is empty.
			content: "http://purl.org/rss/1.0/modules/content/",
		},
		customData: [
			`<atom:link href="${origin}${localePath(locale, "/rss.xml")}" rel="self" type="application/rss+xml"/>`,
			`<language>${DATE_LOCALE[locale].toLowerCase()}</language>`,
			`<lastBuildDate>${new Date().toUTCString()}</lastBuildDate>`,
		].join(""),
		items: entriesIn(posts, locale)
			.slice(0, 20)
			.map((post) => {
				const link = `${origin}${entryPath(locale, "posts", post)}`;
				return {
					title: post.title,
					link,
					pubDate: post.publishedAt,
					description: post.excerpt,
					content: htmlOf(withWholeAddresses(parse(post.html, `${post.slug}-`), link)),
				};
			}),
	});

	return new Response(rss.replaceAll(NOT_XML, ""), {
		headers: {
			"Content-Type": "application/rss+xml; charset=utf-8",
			"Cache-Control": "public, max-age=3600",
		},
	});
};
