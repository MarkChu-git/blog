import { isDocumentEvent, ready } from "@payloadcms/live-preview";

/**
 * The page beside the editor. The admin says when a draft has been saved, and the page is asked for
 * again: what is shown is what the server makes of it, the light and the type included. Only `main`
 * is exchanged, so the page stays where it is scrolled to.
 */
const serverURL = location.origin;

addEventListener("message", (event) => {
	if (isDocumentEvent(event, serverURL)) {
		void (async () => {
			const response = await fetch(location.href);
			const page = new DOMParser().parseFromString(await response.text(), "text/html");
			const [now, next] = [document, page].map((d) => d.querySelector("main"));
			if (now && next) {
				now.replaceWith(next);
			}
		})();
	}
});
ready({ serverURL });
