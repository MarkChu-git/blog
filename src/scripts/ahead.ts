/**
 * Fetches the pages of the menu once this one is done, so that pressing one shows it at once. The
 * rules in Base.astro wait for a pointer to rest on a link, and a finger does not. Only the HTML is
 * fetched, a few KB each, and nothing at all for somebody who saves data.
 *
 * A browser without speculation rules (Safari, Firefox) cannot keep a page for later. There the
 * page is only asked for: from then on Cloudflare has it, and nobody waits until it is made.
 */
const MENU = "[data-stop]:not([aria-current])";

const hasRules = "supports" in HTMLScriptElement && HTMLScriptElement.supports("speculationrules");

function fetchAhead() {
	if (hasRules) {
		const rules = document.createElement("script");
		rules.type = "speculationrules";
		rules.textContent = JSON.stringify({
			prefetch: [{ where: { selector_matches: MENU }, eagerness: "immediate" }],
		});
		document.head.appendChild(rules);
		return;
	}
	for (const { href } of document.querySelectorAll<HTMLAnchorElement>(MENU)) {
		// Whoever presses the link hears of an error, so nobody needs to here.
		fetch(href, { priority: "low" }).catch(() => null);
	}
}

const connection =
	"connection" in navigator ? (navigator.connection as { saveData?: boolean }) : {};
// A draft is in a frame of Inkstone, and nobody goes anywhere from there.
if (globalThis.top === globalThis.self && !connection.saveData) {
	if (document.readyState === "complete") {
		fetchAhead();
	} else {
		addEventListener("load", fetchAhead, { once: true });
	}
}
