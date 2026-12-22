import type { Page } from "@playwright/test";

import { PATH } from "../support/seed-content";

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
	PATH.article,
	"/notes",
	"/series",
	"/projects",
	PATH.project,
	"/docs",
	PATH.docDeploy,
	"/search",
	"/archive",
	PATH.page,
];

export const ARTICLE = PATH.article;
