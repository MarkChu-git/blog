/**
 * Response headers of the public site.
 *
 * The Content-Security-Policy is deliberately the part that needs no inventory of the page's inline
 * scripts: it stops a page being used to inject plugins or a `<base>`, to post a form to another
 * site, or to be framed by one. It does not restrict `script-src`; the site's inline scripts
 * (theme, speculation rules, island hydration) would each need a hash for that, and a block made in
 * Inkstone can bring a script of its own.
 *
 * There is no X-Frame-Options: `frame-ancestors` says the same, and the page for drafts has to say
 * that Inkstone may frame it, which the older header cannot.
 */

export const SECURITY_HEADERS = {
	"Content-Security-Policy":
		"base-uri 'self'; object-src 'none'; form-action 'self'; frame-ancestors 'self'",
	"X-Content-Type-Options": "nosniff",
	"Referrer-Policy": "strict-origin-when-cross-origin",
	"Permissions-Policy": "camera=(), microphone=(), geolocation=(), payment=()",
} as const;

/** Two years, the value hstspreload.org asks for. No `preload`: that is the owner's decision. */
export const HSTS = "max-age=63072000; includeSubDomains";

/** The policy of a page that Inkstone shows in a frame, beside what is being written. */
export const framedBy = (origin: string): string =>
	SECURITY_HEADERS["Content-Security-Policy"].replace(
		"frame-ancestors 'self'",
		`frame-ancestors ${origin}`,
	);

/**
 * The policy of a page made of what another site has sent (src/pages/embed/post.astro). It is no
 * part of this site, whatever is in it: no script but the one named here, by its hash, and an
 * origin of its own. The editor may frame it, because it shows a draft with such a post.
 */
export const strangerPolicy = (editor: string, scriptHash: string): string =>
	[
		"default-src 'none'",
		"img-src https: data:",
		"media-src https:",
		"style-src 'self' 'unsafe-inline'",
		`script-src 'sha256-${scriptHash}'`,
		"base-uri 'self'",
		"form-action 'none'",
		`frame-ancestors 'self' ${editor}`,
		"sandbox allow-scripts allow-popups allow-popups-to-escape-sandbox",
	].join("; ");

/**
 * Returns the response with the site's security headers added. A header the response already has is
 * kept, so a route can set a policy of its own.
 */
export function withSecurityHeaders(request: Request, response: Response): Response {
	// A response from fetch() or the assets binding has immutable headers; copy it to change them.
	const out = new Response(response.body, response);
	for (const [name, value] of Object.entries(SECURITY_HEADERS)) {
		if (!out.headers.has(name)) {
			out.headers.set(name, value);
		}
	}
	// Browsers ignore HSTS over http, but a local preview should not advertise it either.
	if (new URL(request.url).protocol === "https:" && !out.headers.has("Strict-Transport-Security")) {
		out.headers.set("Strict-Transport-Security", HSTS);
	}
	return out;
}
