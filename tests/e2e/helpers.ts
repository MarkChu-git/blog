import type { Page } from "@playwright/test";

/** Collects uncaught exceptions and console errors for the life of a page. */
export function watchErrors(page: Page): string[] {
	const errors: string[] = [];
	page.on("pageerror", (e) => errors.push(`pageerror: ${e.message}`));
	page.on("console", (m) => {
		if (m.type() === "error") {
			errors.push(`console: ${m.text()}`);
		}
	});
	return errors;
}

/** Public pages that exist in the seed content. */
export const PAGES = [
	"/",
	"/posts",
	"/posts/emdash-from-scratch-part-3",
	"/notes",
	"/projects",
	"/projects/dotfiles",
	"/docs",
	"/docs/deploying-to-cloudflare",
	"/search",
	"/archive",
	"/pages/about",
];

export const ARTICLE = "/posts/emdash-from-scratch-part-3";
