import type { APIRoute } from "astro";
import { getEmDashCollection, getSiteSettings } from "emdash";

import { DATE_LOCALE, localePath, toLocale } from "../i18n/locale";
import { pageStrings } from "../i18n/page";
import { homeSentence } from "../utils/page-intro";
import { resolveBlogSiteIdentity } from "../utils/site-identity";
import { entryPath } from "../utils/translations";

export const GET: APIRoute = async ({ site, url, currentLocale }) => {
	const locale = toLocale(currentLocale);
	// `site` stringifies with a trailing slash ("https://x.com/"); the links below add their own.
	const siteUrl = (site?.toString() ?? url.origin).replace(/\/+$/u, "");
	const [settings, sentence] = await Promise.all([getSiteSettings(), homeSentence(locale)]);
	const { siteTitle, siteTagline } = resolveBlogSiteIdentity(settings, locale);

	const { entries: posts } = await getEmDashCollection("posts", {
		locale,
		orderBy: { published_at: "desc" },
		limit: 20,
	});

	const home = localePath(locale, "/");
	const items = posts
		.map((post) => {
			if (!post.data.publishedAt) {
				return null;
			}
			const pubDate = post.data.publishedAt.toUTCString();

			const postUrl = `${siteUrl}${entryPath(locale, "posts", post)}`;
			const title = escapeXml(post.data.title || pageStrings[locale].untitled);
			const description = escapeXml(post.data.excerpt ?? "");

			return `    <item>
      <title>${title}</title>
      <link>${postUrl}</link>
      <guid isPermaLink="true">${postUrl}</guid>
      <pubDate>${pubDate}</pubDate>
      <description>${description}</description>
    </item>`;
		})
		.filter(Boolean)
		.join("\n");

	const rss = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
  <channel>
    <title>${escapeXml(siteTitle)}</title>
    <description>${escapeXml(sentence.text || siteTagline)}</description>
    <link>${siteUrl}${home === "/" ? "" : home}</link>
    <atom:link href="${siteUrl}${localePath(locale, "/rss.xml")}" rel="self" type="application/rss+xml"/>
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

const XML_ESCAPE_PATTERNS = [
	[/&/gu, "&amp;"],
	[/</gu, "&lt;"],
	[/>/gu, "&gt;"],
	[/"/gu, "&quot;"],
	[/'/gu, "&apos;"],
] as const;

function escapeXml(str: string): string {
	let result = str;
	for (const [pattern, replacement] of XML_ESCAPE_PATTERNS) {
		result = result.replace(pattern, replacement);
	}
	return result;
}
