import { readFileSync } from "node:fs";

interface Seed {
	content: Record<string, { slug: string; status?: string }[]>;
	taxonomies: { name: string; terms?: { slug: string }[] }[];
}

const seed = JSON.parse(readFileSync("seed/seed.json", "utf8")) as Seed;

// Drafts are not public: they 404, which is covered by the HTTP suite, not by the page matrix.
const slugs = (collection: string) =>
	(seed.content[collection] ?? []).filter((e) => e.status !== "draft").map((e) => e.slug);
const terms = (taxonomy: string) =>
	(seed.taxonomies.find((t) => t.name === taxonomy)?.terms ?? []).map((t) => t.slug);

/**
 * Every public route, derived from seed/seed.json so new content is covered automatically. Draft
 * entries are left out because they are not served.
 */
export const ROUTES: string[] = [
	"/",
	"/posts",
	"/notes",
	"/projects",
	"/docs",
	"/search",
	"/archive",
	...slugs("pages").map((s) => `/pages/${s}`),
	...slugs("posts").map((s) => `/posts/${s}`),
	...slugs("projects").map((s) => `/projects/${s}`),
	...slugs("docs").map((s) => `/docs/${s}`),
	...terms("category").map((s) => `/category/${s}`),
	...terms("tag").map((s) => `/tag/${s}`),
	...terms("series").map((s) => `/series/${s}`),
];

/** Pages with long-form article bodies. */
export const ARTICLES = ROUTES.filter((r) => r.startsWith("/posts/"));
