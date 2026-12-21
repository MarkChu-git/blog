/**
 * Where the command palette may send the browser. Kept apart from `safe-href.ts`, which imports
 * `emdash` and so must stay out of the palette's client chunk.
 */

/**
 * True for a site-relative path (`/posts/x`) and nothing else. A search hit must never be able to
 * navigate to a script URL, to another origin, or to a protocol-relative URL, which browsers
 * resolve off-site (`//evil.test`, and `/\evil.test` once the backslash is normalised).
 */
export function isInternalPath(href: string): boolean {
	// Browsers drop tab, CR and LF while parsing a URL, so a slash, a tab and `/evil.test` becomes
	// `//evil.test`. Any control character is refused for the same reason.
	for (const char of href) {
		const code = char.codePointAt(0) ?? 0;
		if (code < 32 || code === 127) {
			return false;
		}
	}
	return href.startsWith("/") && !href.startsWith("//") && !href.startsWith("/\\");
}

/**
 * True when the palette may follow the link: a site-relative path, or an absolute http(s) URL (an
 * editor can point a menu item at another site). Everything else, `javascript:` and `data:`
 * included, is refused.
 */
export function isFollowableHref(href: string): boolean {
	if (isInternalPath(href)) {
		return true;
	}
	try {
		const { protocol } = new URL(href);
		return protocol === "https:" || protocol === "http:";
	} catch {
		return false;
	}
}
