import astro from "@astrojs/cloudflare/entrypoints/server";

import { withSecurityHeaders } from "./utils/security-headers";

/** Methods the public, server-rendered pages answer to. */
const PAGE_METHODS = new Set(["GET", "HEAD", "OPTIONS"]);
/** Where Inkstone says that something was published (src/pages/api/inkstone.ts). */
const HOOK = "/api/inkstone";

/** Astro's Worker, with the site's headers on what it answers. */
export default {
	async fetch(request, env, context) {
		// Pages are read-only. Without this guard Astro answers a POST/PUT/DELETE to any page
		// with the page itself and a 200.
		if (!PAGE_METHODS.has(request.method) && new URL(request.url).pathname !== HOOK) {
			return new Response("Method Not Allowed", {
				status: 405,
				headers: { Allow: "GET, HEAD, OPTIONS", "Content-Type": "text/plain; charset=utf-8" },
			});
		}
		return withSecurityHeaders(request, await astro.fetch(request, env, context));
	},
} satisfies ExportedHandler<Env>;
