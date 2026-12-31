/**
 * Inkstone, where everything on this site is written, and how to ask it. It holds three spaces for
 * this one site, since each has addresses of its own: the blog with its pages, the notes, and the
 * docs. A space is read with its key, a secret of the Worker (`scripts/setup-inkstone.ts` makes the
 * spaces and says what to set).
 */
import { inkstone, type Post } from "@tuuhub/inkstone/site";
import { env } from "cloudflare:workers";

export type { Post, Text } from "@tuuhub/inkstone/site";

/**
 * Set while the site is built, because the image service may only read from there
 * (astro.config.ts).
 */
export const INKSTONE = import.meta.env.INKSTONE_URL;

export const SPACES = ["blog", "notes", "docs"] as const;
export type Space = (typeof SPACES)[number];

const KEYS = {
	blog: "INKSTONE_KEY",
	notes: "INKSTONE_NOTES_KEY",
	docs: "INKSTONE_DOCS_KEY",
} as const satisfies Record<Space, string>;

function keyOf(space: Space): string {
	const key = env[KEYS[space]];
	if (!key) {
		throw new Error(`${KEYS[space]} is not set: the key of the space "${space}" in Inkstone.`);
	}
	return key;
}

/**
 * One question to a space, `null` when there is no such thing. The package has `posts()` and
 * `post()`, but its lists fetch every text to throw them away, it gives no list with texts (search
 * and the notes need one), and it has no way to say what this site draws itself.
 */
async function ask<T>(space: Space, path: string, query: string): Promise<T | null> {
	// Callouts, galleries and films come without the looks Inkstone has for them: those here are ours.
	const url = new URL(`/api/site/${path}?draws=cards,film&${query}`, INKSTONE);
	const response = await fetch(url, {
		headers: { Authorization: `Bearer ${keyOf(space)}` },
		signal: AbortSignal.timeout(10_000),
	});
	if (response.status === 404) {
		return null;
	}
	if (!response.ok) {
		throw new Error(`Inkstone answered ${response.status} for ${path} in "${space}"`);
	}
	return response.json<T>();
}

/** All that is published in a space, the newest first, or in the order somebody gave it by hand. */
async function all(space: Space, query: string): Promise<Post[]> {
	const answer = await ask<{ posts: Post[] }>(space, "posts", query);
	if (!answer) {
		throw new Error(`There is no Inkstone at ${INKSTONE}`);
	}
	return answer.posts;
}

/** For lists: without the texts (`html` and `markdown` are missing). */
export const listOf = (space: Space) => all(space, "brief");

/** The same with every text. */
export const textsOf = (space: Space) => all(space, "");

/** With every text as a feed wants it: no styles, no classes, and a link for what needs a script. */
export const plainTextsOf = (space: Space) => all(space, "plain");

/** With every text as Markdown too, where agents may have that. */
export const cleanTextsOf = (space: Space) => all(space, "clean");

/** One entry as Markdown for agents, with whose it is and where the original stands; or a 404. */
export const markdownOf = (space: Space, slug: string, lang: string): Promise<Response> =>
	inkstone({ url: INKSTONE, key: keyOf(space) }).markdown(slug, lang);

/** One entry with its texts, by its slug or one that it had before. */
export async function oneOf(space: Space, slug: string): Promise<Post | null> {
	// `clean` says whether there is Markdown of it for agents, which can be switched off in Inkstone.
	const answer = await ask<{ post: Post }>(space, `posts/${encodeURIComponent(slug)}`, "clean");
	const post = answer?.post;
	// The API also knows an entry by its id, which is no address for readers.
	return post && (post.slug === slug || post.former?.includes(slug)) ? post : null;
}

/** What somebody is writing at the moment, by the key that Inkstone opened it with. */
export async function draftOf(space: Space, key: string): Promise<Post | null> {
	const answer = await ask<{ post: Post }>(space, `drafts/${encodeURIComponent(key)}`, "");
	return answer?.post ?? null;
}

/** Which space it is that says something has changed; `null` when it is somebody else. */
export async function changedSpace(request: Request): Promise<Space | null> {
	const copy = {
		method: "POST",
		headers: { "X-Inkstone-Signature": request.headers.get("X-Inkstone-Signature") ?? "" },
		body: await request.text(),
	};
	const said = await Promise.all(
		SPACES.map(async (space) => {
			const { hook } = inkstone({ url: INKSTONE, key: keyOf(space) });
			// It only checks the signature here: what there is to do is the same for every event.
			const answer = await hook(() => null)(new Request(request.url, copy));
			return answer.ok ? space : null;
		}),
	);
	return said.find((space) => space !== null) ?? null;
}
