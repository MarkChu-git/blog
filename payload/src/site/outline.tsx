import { createRoot, type Root } from "react-dom/client";

import ArticleOutline from "../../../src/ui/article/ArticleOutline";

let drawn: { place: HTMLElement; root: Root } | undefined;

/** The table of contents, the one part of a page that is drawn in the browser. */
export function drawOutline(place: HTMLElement) {
	if (drawn?.place === place) {
		return;
	}
	drawn?.root.unmount();
	drawn = { place, root: createRoot(place) };
	drawn.root.render(<ArticleOutline label={place.dataset.contents} />);
}
