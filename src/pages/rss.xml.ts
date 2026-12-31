import type { APIRoute } from "astro";
import { escapeUTF8 } from "entities";

import { DATE_LOCALE, localePath, toLocale } from "../i18n/locale";
import { entryPath } from "../inkstone/addresses";
import { entriesIn } from "../inkstone/entries";
import { htmlOf, parse, withWholeAddresses } from "../inkstone/html";
import { plainTextsOf } from "../inkstone/source";
import { siteConfig } from "../site.config";
import { homeSentence } from "../utils/page-intro";

export const GET: APIRoute = async ({ url: { origin }, currentLocale }) => {
	const locale = toLocale(currentLocale);
	const [posts, sentence] = await Promise.all([plainTextsOf("blog"), homeSentence(locale)]);

	const home = localePath(locale, "/");
	const items = entriesIn(posts, locale)
		.slice(0, 20)
		.map((post) => {
			const url = `${origin}${entryPath(locale, "posts", post)}`;
			const text = withWholeAddresses(parse(post.html, `${post.slug}-`), url);
			return `    <item>
      <title>${escapeUTF8(post.title)}</title>
      <link>${url}</link>
      <guid isPermaLink="true">${url}</guid>
      <pubDate>${post.publishedAt.toUTCString()}</pubDate>
      <description>${escapeUTF8(post.excerpt)}</description>
      <content:encoded>${escapeUTF8(htmlOf(text))}</content:encoded>
    </item>`;
		})
		.join("\n");

	const rss = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom" xmlns:content="http://purl.org/rss/1.0/modules/content/">
  <channel>
    <title>${escapeUTF8(siteConfig.title)}</title>
    <description>${escapeUTF8(sentence.text)}</description>
    <link>${origin}${home === "/" ? "" : home}</link>
    <atom:link href="${origin}${localePath(locale, "/rss.xml")}" rel="self" type="application/rss+xml"/>
    <language>${DATE_LOCALE[locale].toLowerCase()}</language>
    <lastBuildDate>${new Date().toUTCString()}</lastBuildDate>
${items}
  </channel>
</rss>`;

	return new Response(rss, {
		headers: {
			"Content-Type": "application/rss+xml; charset=utf-8",
			"Cache-Control": "public, max-age=3600",
		},
	});
};
