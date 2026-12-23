import { createRoot } from "react-dom/client";

import ArticleOutline from "../../../src/ui/article/ArticleOutline";

/** The table of contents, the one part of a page that is drawn in the browser. */
export function drawOutline(place: HTMLElement) {
	createRoot(place).render(<ArticleOutline label={place.dataset.contents} />);
}
