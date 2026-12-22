import { readFileSync } from "node:fs";

import { localePath, type Locale } from "../../src/i18n/locale";
import { isPageOfItsOwn } from "../support/page-words";
import { seedIn } from "../support/seed-locale";

interface Seed {
	content: Record<string, { slug: string; status?: string }[]>;
	taxonomies: { name: string; terms?: { slug: string }[] }[];
}

const seed = JSON.parse(readFileSync("seed/seed.json", "utf8")) as Seed;

/** The public pages of one language. */
function routesIn(locale: Locale): string[] {
	const local = seedIn(seed, locale);
	// Drafts are not public: they 404, which is covered by the HTTP suite, not by the page matrix.
	const slugs = (collection: string) =>
		(local.content[collection] ?? []).filter((e) => e.status !== "draft").map((e) => e.slug);
	const terms = (taxonomy: string) =>
		(local.taxonomies.find((t) => t.name === taxonomy)?.terms ?? []).map((t) => t.slug);
	return [
		"/",
		"/posts",
		"/notes",
		"/series",
		"/projects",
		"/docs",
		"/search",
		"/archive",
		...slugs("pages")
			.filter(isPageOfItsOwn)
			.map((s) => `/pages/${s}`),
		...slugs("posts").map((s) => `/posts/${s}`),
		...slugs("projects").map((s) => `/projects/${s}`),
		...slugs("docs").map((s) => `/docs/${s}`),
		...terms("category").map((s) => `/category/${s}`),
		...terms("tag").map((s) => `/tag/${s}`),
		...terms("series").map((s) => `/series/${s}`),
	].map((path) => localePath(locale, path));
}

/** The pages in Chinese: only what has been translated. */
export const CHINESE_ROUTES: string[] = routesIn("zh");

/**
 * Every public route, derived from seed/seed.json so new content is covered automatically. Draft
 * entries are left out because they are not served.
 */
export const ROUTES: string[] = [...routesIn("en"), ...CHINESE_ROUTES];

/** Pages with long-form article bodies. */
export const ARTICLES = ROUTES.filter((r) => /^(?:\/zh)?\/posts\/./u.test(r));
