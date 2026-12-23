/** What the site's pages run in the browser: its own small scripts, and no React. */
import { enhanceCode } from "../../../src/scripts/article";
import "../../../src/scripts/shell";
import "../../../src/scripts/motion";
import "../../../src/scripts/cat";
import "../../../src/scripts/quote";
import "../../../src/scripts/wall";

/** The contents list is only shown, and React for it only fetched, where there is room beside. */
const wide = matchMedia("(min-width: 1100px)");

async function drawContents() {
	const place = document.querySelector<HTMLElement>("[data-contents]");
	if (place && wide.matches) {
		const { drawOutline } = await import("./outline");
		drawOutline(place);
	}
}
void drawContents();
wide.addEventListener("change", () => void drawContents());

if (globalThis.parent !== globalThis.self) {
	void import("./preview").then(({ followEditor }) => {
		followEditor(() => {
			enhanceCode();
			void drawContents();
		});
	});
}
