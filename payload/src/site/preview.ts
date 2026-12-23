import { isDocumentEvent, ready } from "@payloadcms/live-preview";

/**
 * The page beside the editor. The admin says when a draft has been saved, and the page is asked for
 * again: what is shown is what the server makes of it, the light and the type included. Only `main`
 * is exchanged, so the page stays where it is scrolled to; `redraw` adds what scripts put into it.
 */
export function followEditor(redraw: () => void) {
	const serverURL = location.origin;
	let last: AbortController | undefined;

	const refresh = async () => {
		// The answer to an older save must not come after this one.
		last?.abort();
		last = new AbortController();
		const response = await fetch(location.href, { signal: last.signal });
		const page = new DOMParser().parseFromString(await response.text(), "text/html");
		const [now, next] = [document, page].map((d) => d.querySelector("main"));
		if (now && next) {
			now.replaceWith(next);
			redraw();
		} else if (response.ok) {
			location.reload();
		}
	};

	addEventListener("message", (event) => {
		// The library asks for the origin too, but it is a beta, and this is what keeps others out.
		if (event.origin === serverURL && isDocumentEvent(event, serverURL)) {
			refresh().catch((error: unknown) => {
				if (!(error instanceof DOMException && error.name === "AbortError")) {
					console.error(error);
				}
			});
		}
	});
	ready({ serverURL });
}
