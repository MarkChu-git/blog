import handler, { createScheduledHandler } from "@emdash-cms/cloudflare/worker";

import { withSecurityHeaders } from "./utils/security-headers";

export { PluginBridge } from "@emdash-cms/cloudflare/worker";

/** Methods the public, server-rendered pages answer to. */
const PAGE_METHODS = new Set(["GET", "HEAD", "OPTIONS"]);

export default {
	...handler,
	async fetch(request, env, ctx) {
		// Pages are read-only. Without this guard Astro answers a POST/PUT/DELETE to any page
		// with the page itself and a 200. The EmDash admin and API (/_emdash/*) own their own
		// methods (comments, forms, auth and the content API all write through there).
		if (
			!PAGE_METHODS.has(request.method) &&
			!new URL(request.url).pathname.startsWith("/_emdash/")
		) {
			return new Response("Method Not Allowed", {
				status: 405,
				headers: { Allow: "GET, HEAD, OPTIONS", "Content-Type": "text/plain; charset=utf-8" },
			});
		}
		return withSecurityHeaders(request, await handler.fetch(request, env, ctx));
	},
	scheduled: createScheduledHandler(),
} satisfies ExportedHandler;
