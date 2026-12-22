import { EmDashWorker } from "@emdash-cms/cloudflare/worker";

import { withSecurityHeaders } from "./utils/security-headers";

export { PluginBridge } from "@emdash-cms/cloudflare/worker";

/** Methods the public, server-rendered pages answer to. */
const PAGE_METHODS = new Set(["GET", "HEAD", "OPTIONS"]);

/**
 * EmDash's Worker (its scheduled publishing also clears the page cache, which only works from a
 * default export of this class), with the site's headers on what it answers.
 */
export default class SiteWorker extends EmDashWorker {
	public override async fetch(request: Request): Promise<Response> {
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
		return withSecurityHeaders(request, await super.fetch(request));
	}
}
