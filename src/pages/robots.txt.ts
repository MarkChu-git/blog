import type { APIRoute } from "astro";

export const GET: APIRoute = ({ url: { origin } }) =>
	new Response(
		[
			"User-agent: *",
			"Allow: /",
			"Disallow: /draft/",
			"Disallow: /zh/draft/",
			"",
			`Sitemap: ${origin}/sitemap.xml`,
			"",
		].join("\n"),
		{
			headers: {
				"Content-Type": "text/plain; charset=utf-8",
				"Cache-Control": "public, max-age=86400",
			},
		},
	);
