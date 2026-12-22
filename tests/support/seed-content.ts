import { readFileSync } from "node:fs";

import { seedIn } from "./seed-locale";

/**
 * The seed entries the specs lean on by name, and the one place that names them.
 *
 * Replacing `seed/seed.json` with your own content means editing PICKS below (a slug per role) and
 * regenerating the content-bound baselines: `bun run test:aria -- --update-snapshots` and the
 * visual baselines (tests/visual/README.md). Everything else (routes, titles, URLs) follows from
 * the seed, and a pick that no longer exists throws on import with the name of the role.
 */
interface Seed {
	content: Record<string, { slug: string; status?: string; data: { title?: string } }[]>;
}

const seed = seedIn(JSON.parse(readFileSync("seed/seed.json", "utf8")) as Seed);

/** Role -> collection and slug. The comments say what each role must be. */
const PICKS = {
	/** A published post whose body matches the word "static" and that the palette can find by title. */
	post: ["posts", "the-case-for-static"],
	/** A second published post whose title contains another post's title as a prefix-free phrase. */
	postTwo: ["posts", "notes-on-simplicity"],
	/** The long article used for reading-view, TOC and print checks. */
	article: ["posts", "emdash-from-scratch-part-3"],
	/** The first part of the same series as `article`. */
	articleFirst: ["posts", "emdash-from-scratch-part-1"],
	/** A post with `status: "draft"`: it must 404 everywhere. */
	draft: ["posts", "work-in-progress"],
	/** A published note. */
	note: ["notes", "note-ship-small"],
	/** Two published docs. */
	doc: ["docs", "installation"],
	docDeploy: ["docs", "deploying-to-cloudflare"],
	/** Two published projects. */
	project: ["projects", "dotfiles"],
	projectTemplate: ["projects", "emdash-blog-template"],
	/** The static page linked from the menu. */
	page: ["pages", "about"],
} as const;

type Role = keyof typeof PICKS;

const URL_PREFIX: Record<string, string> = {
	posts: "/posts",
	notes: "/notes",
	docs: "/docs",
	projects: "/projects",
	pages: "/pages",
};

function resolve(role: Role) {
	const [collection, slug] = PICKS[role];
	const entry = seed.content[collection]?.find((e) => e.slug === slug);
	if (!entry) {
		throw new Error(
			`seed/seed.json has no ${collection} entry "${slug}" (role "${role}"). ` +
				"Update PICKS in tests/support/seed-content.ts.",
		);
	}
	return { slug, title: entry.data.title ?? slug, path: `${URL_PREFIX[collection]}/${slug}` };
}

const roles = Object.keys(PICKS) as Role[];
const resolved = Object.fromEntries(roles.map((role) => [role, resolve(role)])) as Record<
	Role,
	ReturnType<typeof resolve>
>;

/** URL path of each picked entry, e.g. `PATH.post` is `/posts/the-case-for-static`. */
export const PATH = Object.fromEntries(roles.map((r) => [r, resolved[r].path])) as Record<
	Role,
	string
>;

/** Display title of each picked entry, taken from the seed. */
export const TITLE = Object.fromEntries(roles.map((r) => [r, resolved[r].title])) as Record<
	Role,
	string
>;

/** Slug of each picked entry. */
export const SLUG = Object.fromEntries(roles.map((r) => [r, resolved[r].slug])) as Record<
	Role,
	string
>;
