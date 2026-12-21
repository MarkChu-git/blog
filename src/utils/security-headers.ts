/**
 * Response headers the public site adds on top of EmDash's baseline (nosniff, framing, referrer and
 * permissions policy, all set by EmDash itself).
 *
 * The Content-Security-Policy here is deliberately the part that needs no inventory of the page's
 * inline scripts: it stops a page being used to inject plugins or a `<base>`, to post a form to
 * another site, or to be framed by one. It does not restrict `script-src`; the site's inline
 * scripts (theme, speculation rules, island hydration) would each need a hash for that.
 *
 * There is no Cross-Origin-Opener-Policy on purpose. The admin opens previews with a named
 * `window.open`, so a second Preview click reuses the tab; a COOP page would move that tab into a
 * new browsing-context group and the name lookup would miss, giving the editor a new tab each
 * time.
 *
 * `/_emdash/*` is left alone: EmDash sets its own, stricter policy on the admin and the API.
 */

export const SECURITY_HEADERS = {
	"Content-Security-Policy":
		"base-uri 'self'; object-src 'none'; form-action 'self'; frame-ancestors 'self'",
} as const;

/** Two years, the value hstspreload.org asks for. No `preload`: that is the owner's decision. */
export const HSTS = "max-age=63072000; includeSubDomains";

/** True for admin, API and auth responses, which carry EmDash's own headers. */
export function isEmDashPath(pathname: string): boolean {
	return pathname === "/_emdash" || pathname.startsWith("/_emdash/");
}

/**
 * Returns the response with the site's security headers added. A header the response already has is
 * kept, so a route can set a stricter policy of its own. Upgrades (WebSocket) and EmDash's own
 * paths are returned untouched.
 */
export function withSecurityHeaders(request: Request, response: Response): Response {
	const url = new URL(request.url);
	const upgraded =
		response.status === 101 || Boolean((response as Response & { webSocket?: unknown }).webSocket);
	if (upgraded || isEmDashPath(url.pathname)) {
		return response;
	}
	// A response from fetch() or the assets binding has immutable headers; copy it to change them.
	const out = new Response(response.body, response);
	for (const [name, value] of Object.entries(SECURITY_HEADERS)) {
		if (!out.headers.has(name)) {
			out.headers.set(name, value);
		}
	}
	// Browsers ignore HSTS over http, but a local preview should not advertise it either.
	if (url.protocol === "https:" && !out.headers.has("Strict-Transport-Security")) {
		out.headers.set("Strict-Transport-Security", HSTS);
	}
	return out;
}
