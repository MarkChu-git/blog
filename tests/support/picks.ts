import { entriesOf, type Folder } from "./demo";

/**
 * The entries of `demo/` the specs lean on by name, and the one place that names them.
 *
 * Replacing the demo texts with your own means editing PICKS below (a slug per role) and
 * regenerating the content-bound baselines: `bun run test:aria -- --update-snapshots` and the
 * visual baselines (tests/visual/README.md). Everything else (routes, titles, URLs) follows from
 * the files, and a pick that no longer exists throws on import with the name of the role.
 */

/** Role -> collection and slug. The comments say what each role must be. */
const PICKS = {
	/** A published post whose body matches the word "static" and that the palette can find by title. */
	post: ["posts", "the-case-for-static"],
	/** A second published post whose title contains another post's title as a prefix-free phrase. */
	postTwo: ["posts", "notes-on-simplicity"],
	/** The long article used for reading-view, TOC and print checks. */
	article: ["posts", "inkstone-from-scratch-part-3"],
	/** The first part of the same series as `article`. */
	articleFirst: ["posts", "inkstone-from-scratch-part-1"],
	/** A post with `draft: true`: it must 404 everywhere. */
	draft: ["posts", "work-in-progress"],
	/** A published note. */
	note: ["notes", "note-ship-small"],
	/** Two published docs. */
	doc: ["docs", "installation"],
	docDeploy: ["docs", "deploying-to-cloudflare"],
	/** The static page linked from the menu. */
	page: ["pages", "about"],
	/** A post with one of everything, which is in no list. */
	blocks: ["posts", "every-block"],
} as const satisfies Record<string, [Folder, string]>;

type Role = keyof typeof PICKS;

function resolve(role: Role) {
	const [folder, slug] = PICKS[role];
	const entry = entriesOf(folder).find((e) => e.slug === slug);
	if (!entry) {
		throw new Error(
			`demo/${folder} has no "${slug}" (role "${role}"). Update PICKS in tests/support/picks.ts.`,
		);
	}
	return { slug, title: entry.title || slug, path: `/${folder}/${slug}` };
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

/** Display title of each picked entry, as its file has it. */
export const TITLE = Object.fromEntries(roles.map((r) => [r, resolved[r].title])) as Record<
	Role,
	string
>;

/** Slug of each picked entry. */
export const SLUG = Object.fromEntries(roles.map((r) => [r, resolved[r].slug])) as Record<
	Role,
	string
>;
