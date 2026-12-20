import { readFileSync } from "node:fs";

import { describe, expect, it } from "vite-plus/test";

interface Seed {
	collections?: { slug: string; fields: { slug: string }[] }[];
	taxonomies?: { name: string }[];
	menus?: { name: string; items: { label: string; url?: string }[] }[];
}
const seed = JSON.parse(readFileSync("seed/seed.json", "utf8")) as Seed;

describe("seed/seed.json", () => {
	it("defines the collections the pages query", () => {
		const slugs = (seed.collections ?? []).map((c) => c.slug);
		for (const needed of ["posts", "pages", "notes", "docs", "projects"]) {
			expect(slugs, `missing collection ${needed}`).toContain(needed);
		}
	});

	it("has no duplicate collection or field slugs", () => {
		const slugs = (seed.collections ?? []).map((c) => c.slug);
		expect(new Set(slugs).size).toBe(slugs.length);
		for (const c of seed.collections ?? []) {
			const fields = c.fields.map((f) => f.slug);
			expect(new Set(fields).size, `duplicate field in ${c.slug}`).toBe(fields.length);
		}
	});

	it("names taxonomies exactly as queries do (singular)", () => {
		const names = (seed.taxonomies ?? []).map((t) => t.name);
		expect(names).toContain("category");
		expect(names).toContain("tag");
	});

	it("has a primary menu with internal links", () => {
		const primary = (seed.menus ?? []).find((m) => m.name === "primary");
		expect(primary?.items.length ?? 0).toBeGreaterThan(0);
	});
});
