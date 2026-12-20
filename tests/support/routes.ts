import { ROUTES } from "../e2e/routes";

/**
 * A small, representative slice of the route table for the heavier resilience scenarios: a list, an
 * article, a detail page, the stream, docs, search and a static page.
 */
export const SAMPLE_ROUTES: string[] = [
	"/",
	"/posts",
	"/posts/emdash-from-scratch-part-3",
	"/notes",
	"/projects",
	"/projects/dotfiles",
	"/docs/deploying-to-cloudflare",
	"/search",
	"/archive",
	"/pages/about",
];

// A renamed or unpublished page must fail loudly here, not silently shrink the sample.
const stale = SAMPLE_ROUTES.filter((route) => !ROUTES.includes(route));
if (stale.length > 0) {
	throw new Error(`SAMPLE_ROUTES lists routes that are not public: ${stale.join(", ")}`);
}
