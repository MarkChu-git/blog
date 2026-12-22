import { ROUTES } from "../e2e/routes";
import { PATH } from "./seed-content";

/**
 * A small, representative slice of the route table for the heavier resilience scenarios: a list, an
 * article, a detail page, the stream, docs, search and a static page.
 */
export const SAMPLE_ROUTES: string[] = [
	"/",
	"/posts",
	PATH.article,
	"/notes",
	"/series",
	"/series/emdash-from-scratch",
	PATH.docDeploy,
	"/search",
	"/archive",
	PATH.page,
];

// A renamed or unpublished page must fail loudly here, not silently shrink the sample.
const stale = SAMPLE_ROUTES.filter((route) => !ROUTES.includes(route));
if (stale.length > 0) {
	throw new Error(`SAMPLE_ROUTES lists routes that are not public: ${stale.join(", ")}`);
}
