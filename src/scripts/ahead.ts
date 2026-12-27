/**
 * Asks for the pages of the menu once this one is done, in a browser without speculation rules
 * (Safari, Firefox); the others fetch them by the rules in Base.astro. The answer cannot be kept
 * for later here, but from then on Cloudflare has the page, and nobody waits until it is made.
 */
const hasRules = "supports" in HTMLScriptElement && HTMLScriptElement.supports("speculationrules");
// A draft is in a frame of Inkstone, and nobody goes anywhere from there.
if (!hasRules && globalThis.top === globalThis.self) {
	addEventListener("load", () => {
		for (const { href } of document.querySelectorAll<HTMLAnchorElement>(
			"[data-stop]:not([aria-current])",
		)) {
			// Whoever presses the link hears of an error, so nobody needs to here.
			fetch(href).catch(() => null);
		}
	});
}
