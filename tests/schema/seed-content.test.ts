import { readFileSync } from "node:fs";

import { describe, expect, it } from "vite-plus/test";

import { PATH, SLUG, TITLE } from "../support/seed-content";

interface Seed {
	content: Record<string, { slug: string; status?: string; data: { title?: string } }[]>;
}

interface Menus {
	menus: { items: { url?: string }[] }[];
}

const seed = JSON.parse(readFileSync("seed/seed.json", "utf8")) as Seed;
const find = (path: string) => {
	const [, collection, slug] = path.split("/");
	return seed.content[collection ?? ""]?.find((e) => e.slug === slug);
};

describe("the entries the specs pick by name", () => {
	it.each(Object.keys(PATH))(
		"%s exists in the seed and is published, or a draft for `draft`",
		(role) => {
			const entry = find(PATH[role as keyof typeof PATH]);
			expect(entry, role).toBeDefined();
			expect(entry?.status ?? "published", role).toBe(role === "draft" ? "draft" : "published");
		},
	);

	it("takes titles from the seed, not from a copy", () => {
		for (const role of Object.keys(TITLE) as (keyof typeof TITLE)[]) {
			const entry = find(PATH[role]);
			expect(TITLE[role], role).toBe(entry?.data.title ?? SLUG[role]);
		}
	});

	it("picks a post slug with a hyphen, which the spaced-slug 404 test turns into a space", () => {
		expect(SLUG.post).toContain("-");
	});

	it("links the picked page from the seed's menu", () => {
		const menus = (JSON.parse(readFileSync("seed/seed.json", "utf8")) as Menus).menus;
		const urls = menus.flatMap((m) => m.items.map((i) => i.url));
		expect(urls).toContain(PATH.page);
	});

	it("has a series: the article and the first part are different posts", () => {
		expect(PATH.article).not.toBe(PATH.articleFirst);
	});

	it("keeps the two compared posts and the two docs and projects distinct", () => {
		expect(new Set([PATH.post, PATH.postTwo, PATH.article]).size).toBe(3);
		expect(PATH.doc).not.toBe(PATH.docDeploy);
		expect(PATH.project).not.toBe(PATH.projectTemplate);
	});
});
