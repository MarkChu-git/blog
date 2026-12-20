import { describe, expect, it } from "vite-plus/test";

import { seed } from "./support/seed";
import { pageRoutes, read, walk } from "./support/site";

/** Fields every entry has regardless of the schema (see `emdash-env.d.ts`). */
const SYSTEM = new Set([
	"id",
	"slug",
	"status",
	"createdAt",
	"updatedAt",
	"publishedAt",
	"byline",
	"bylines",
	"terms",
	"locale",
]);

const collectionFields = new Map(
	(seed.collections ?? []).map((c) => [c.slug, new Set(c.fields.map((f) => f.slug))]),
);
const collectionNames = new Set(collectionFields.keys());
const taxonomyNames = new Set((seed.taxonomies ?? []).map((t) => t.name));

/** Collections a source file queries, by the literal first argument of the EmDash query helpers. */
function queriedCollections(source: string): string[] {
	return [
		...new Set(
			[...source.matchAll(/getEmDash(?:Collection|Entry)\(\s*"([^"]+)"/gu)].map((m) => m[1] ?? ""),
		),
	];
}

/** Field names read through `.data.<name>`. */
function dataReads(source: string): string[] {
	return [...new Set([...source.matchAll(/\.data\.(\w+)/gu)].map((m) => m[1] ?? ""))];
}

const sources = walk("src", (f) => /\.(astro|tsx?)$/u.test(f) && !f.includes("vendor")).map(
	(file) => ({
		file,
		text: read(file),
	}),
);
const querying = sources.filter((s) => queriedCollections(s.text).length > 0);

describe("collections queried by the site exist in the seed", () => {
	it("finds the files that query content", () => {
		expect(querying.length).toBeGreaterThanOrEqual(12);
	});

	it.each(querying.map((s) => [s.file, s] as const))(
		"%s only queries declared collections",
		(_file, s) => {
			for (const name of queriedCollections(s.text)) {
				expect(collectionNames.has(name), name).toBe(true);
			}
		},
	);

	it("queries every seeded collection somewhere", () => {
		const queried = new Set(querying.flatMap((s) => queriedCollections(s.text)));
		for (const name of collectionNames) {
			expect(queried.has(name), `${name} is never queried`).toBe(true);
		}
	});
});

describe("fields read from entries exist in the schema", () => {
	it.each(querying.map((s) => [s.file, s] as const))(
		"%s reads only fields its collections define",
		(_file, s) => {
			const allowed = new Set(SYSTEM);
			for (const name of queriedCollections(s.text)) {
				for (const field of collectionFields.get(name) ?? []) {
					allowed.add(field);
				}
			}
			for (const field of dataReads(s.text)) {
				expect(allowed.has(field), `.data.${field}`).toBe(true);
			}
		},
	);

	it("never reads a field that no collection defines, anywhere in src", () => {
		const everything = new Set(SYSTEM);
		for (const fields of collectionFields.values()) {
			for (const f of fields) {
				everything.add(f);
			}
		}
		for (const s of sources) {
			for (const field of dataReads(s.text)) {
				expect(everything.has(field), `${s.file}: .data.${field}`).toBe(true);
			}
		}
	});

	it("reads each content field somewhere, so no field is dead weight", () => {
		const read_ = new Set(sources.flatMap((s) => dataReads(s.text)));
		for (const [collection, fields] of collectionFields) {
			for (const field of fields) {
				const used =
					read_.has(field) || sources.some((s) => new RegExp(`\\b${field}\\b`, "u").test(s.text));
				expect(used, `${collection}.${field} is never referenced`).toBe(true);
			}
		}
	});

	it("the scanner catches a bad field (mutation)", () => {
		const mutated = `await getEmDashCollection("posts"); post.data.subtitle`;
		const allowed = collectionFields.get("posts") ?? new Set<string>();
		const bad = dataReads(mutated).filter((f) => !allowed.has(f) && !SYSTEM.has(f));
		expect(bad).toStrictEqual(["subtitle"]);
	});

	it("the scanner catches a bad collection (mutation)", () => {
		expect(queriedCollections('getEmDashEntry("recipes", slug)')).toStrictEqual(["recipes"]);
		expect(collectionNames.has("recipes")).toBe(false);
	});

	it("handles multi-line calls", () => {
		expect(queriedCollections('getEmDashCollection(\n\t"notes",\n')).toStrictEqual(["notes"]);
	});
});

describe("taxonomies queried by the site exist in the seed", () => {
	const named = sources.flatMap((s) =>
		[...s.text.matchAll(/(?:getTaxonomyTerms|getTerm|getEntryTerms)\([^"')]*"([^"]+)"/gu)].map(
			(m) => ({ file: s.file, name: m[1] ?? "" }),
		),
	);

	it("finds taxonomy queries to check", () => {
		expect(named.length).toBeGreaterThan(0);
	});

	it("uses names that match the seed's `name` exactly (not plurals)", () => {
		for (const { file, name } of named) {
			expect(taxonomyNames.has(name), `${file}: ${name}`).toBe(true);
		}
	});

	it("filters collection queries by declared taxonomy names", () => {
		const filters = sources
			.filter((s) => s.file.startsWith("src/pages/"))
			.flatMap((s) =>
				[...s.text.matchAll(/where:\s*\{\s*(\w+):/gu)].map((m) => ({
					file: s.file,
					name: m[1] ?? "",
				})),
			);
		for (const { file, name } of filters) {
			expect(taxonomyNames.has(name), `${file}: where ${name}`).toBe(true);
		}
	});

	it("finds the taxonomy filters used by term pages", () => {
		const names = sources
			.filter((s) => s.file.startsWith("src/pages/"))
			.flatMap((s) => [...s.text.matchAll(/where:\s*\{\s*(\w+):/gu)].map((m) => m[1]));
		expect(names.toSorted()).toStrictEqual(["category", "series", "series", "tag"]);
	});

	it("never uses a plural taxonomy name in a query (mutation guard)", () => {
		expect(taxonomyNames.has("categories")).toBe(false);
		expect(taxonomyNames.has("tags")).toBe(false);
	});
});

describe("route templates match the collections they list", () => {
	it("serves every collection with a public detail page from a [slug] route", () => {
		const patterns = pageRoutes().map((p) => p.pattern);
		for (const collection of ["posts", "pages", "projects", "docs"]) {
			expect(patterns).toContain(`/${collection}/[slug]`);
		}
	});

	it("serves an index for every collection with a listing", () => {
		const patterns = pageRoutes().map((p) => p.pattern);
		for (const collection of ["posts", "notes", "projects", "docs"]) {
			expect(patterns).toContain(`/${collection}`);
		}
	});

	it("has a term route for every public taxonomy", () => {
		const patterns = pageRoutes().map((p) => p.pattern);
		for (const taxonomy of ["category", "tag", "series"]) {
			expect(patterns).toContain(`/${taxonomy}/[slug]`);
		}
	});

	it("does not serve a section route, since docs sections are sidebar groups", () => {
		expect(pageRoutes().map((p) => p.pattern)).not.toContain("/section/[slug]");
	});
});

describe("the live content config", () => {
	it("registers the EmDash loader without extra collections", () => {
		const config = read("src/live.config.ts");
		expect(config).toContain("emdashLoader");
		expect(config).not.toMatch(/defineCollection\(/u);
	});
});
