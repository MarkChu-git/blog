/** What the site's pages run in the browser: its own small scripts, and no React. */
import "../../../src/scripts/shell";
import "../../../src/scripts/motion";
import "../../../src/scripts/article";
import "../../../src/scripts/cat";
import "../../../src/scripts/quote";
import "../../../src/scripts/wall";

const contents = document.querySelector<HTMLElement>("[data-contents]");
if (contents && matchMedia("(min-width: 1100px)").matches) {
	void import("./outline").then(({ drawOutline }) => {
		drawOutline(contents);
	});
}

if (globalThis.parent !== globalThis.self) {
	void import("./preview");
}
