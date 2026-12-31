import { vi } from "vite-plus/test";

import type { Post, Space, Text } from "../../src/inkstone/source";

/** A text with only what a test is about. */
const textOf = ({ seo, ...more }: Partial<Omit<Text, "seo">> & { seo?: Partial<Text["seo"]> }) =>
	({
		title: "A title",
		excerpt: "",
		html: "",
		words: 100,
		...more,
		seo: { title: "", description: more.excerpt ?? "", ...seo },
	}) as Text;

type Said = Partial<Omit<Post, "texts" | "tags">> & {
	/** Texts by language; a word alone is the title of one. */
	texts?: Record<string, string | Parameters<typeof textOf>[0]>;
	tags?: { slug: string; name: string; names?: Record<string, string> }[];
};

/** A post as Inkstone gives it, called after its slug unless it is said otherwise. */
export function postOf(slug: string, { texts, tags = [], ...more }: Said = {}): Post {
	const said = Object.entries(texts ?? { en: `Title of ${slug}` });
	return {
		id: `id-of-${slug}`,
		slug,
		former: [],
		lang: said[0]?.[0] ?? "en",
		release: `release-of-${slug}`,
		publishedAt: "2026-05-01T09:00:00Z",
		updatedAt: "2026-05-02T09:00:00Z",
		visibility: "public",
		noindex: false,
		canonical: "",
		shareImage: "",
		shareImageAlt: "",
		shareImageCaption: "",
		authors: [],
		fields: {},
		...more,
		tags: tags.map((tag) => ({ names: {}, ...tag })),
		texts: Object.fromEntries(
			said.map(([lang, text]) => [lang, textOf(typeof text === "string" ? { title: text } : text)]),
		),
	} as unknown as Post;
}

/** What was asked of the made-up Inkstone, newest last. */
export interface Asked {
	space: string;
	path: string;
	query: URLSearchParams;
}

/**
 * An Inkstone with these posts in it, in the place of `fetch`: it knows its keys, its lists and an
 * entry by its slug, its id or a slug it had before. `drafts` are open by their keys.
 */
export function pretendInkstone(
	spaces: Partial<Record<Space, Post[]>>,
	drafts: Record<string, Post> = {},
): Asked[] {
	const asked: Asked[] = [];
	const find = (space: string, path: string) => {
		const posts = spaces[space as Space] ?? [];
		const [kind, name] = path.split("/").map((part) => decodeURIComponent(part));
		if (kind === "drafts") {
			return drafts[name] && { post: drafts[name] };
		}
		if (name === undefined) {
			return { posts };
		}
		const post = posts.find(
			({ id, slug, former }) => slug === name || id === name || former?.includes(name),
		);
		return post && { post };
	};
	vi.stubGlobal("fetch", (input: URL, init?: RequestInit) => {
		const space =
			new Headers(init?.headers).get("Authorization")?.replace("Bearer key-of-", "") ?? "";
		const path = input.pathname.replace("/api/site/", "");
		asked.push({ space, path, query: input.searchParams });
		const found = find(space, path);
		return Promise.resolve(
			found ? Response.json(found) : Response.json({ error: "Not found" }, { status: 404 }),
		);
	});
	return asked;
}
