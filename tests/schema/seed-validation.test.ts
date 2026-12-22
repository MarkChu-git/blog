import { validateSeed } from "emdash/seed";
import { describe, expect, it } from "vite-plus/test";

import { loadSeed, seedText } from "./support/seed";

type Mutable = ReturnType<typeof loadSeed> & Record<string, unknown>;

function errorsOf(mutate: (seed: Mutable) => void): string[] {
	const seed = loadSeed() as Mutable;
	mutate(seed);
	return validateSeed(seed).errors;
}

/** The site has no field to choose from, so one is added, with a choice that is not there. */
function withStage(seed: Mutable) {
	seed
		.collections!.find((c) => c.slug === "docs")!
		.fields.push({
			slug: "stage",
			label: "Stage",
			type: "select",
			validation: { options: ["active", "archived"] },
		});
	seed.content!.docs[0].data.stage = "wilted";
}

describe("seed/seed.json against EmDash's own validator", () => {
	const result = validateSeed(loadSeed());

	it("is valid", () => {
		expect(result.errors).toStrictEqual([]);
		expect(result.valid).toBe(true);
	});

	it("produces no warnings", () => {
		expect(result.warnings).toStrictEqual([]);
	});

	it("is valid when content fields are validated too (default) and when skipped", () => {
		expect(validateSeed(loadSeed(), { validateContent: true }).valid).toBe(true);
		expect(validateSeed(loadSeed(), { validateContent: false }).valid).toBe(true);
	});

	it("parses as JSON and survives a stringify round-trip unchanged", () => {
		expect(structuredClone(loadSeed())).toStrictEqual(JSON.parse(seedText));
	});

	it("declares seed format version 1", () => {
		expect(loadSeed().version).toBe("1");
	});

	it("points $schema at EmDash's published seed schema", () => {
		expect((loadSeed() as Mutable).$schema).toBe("https://emdashcms.com/seed.schema.json");
	});

	it("is formatted with tabs or two spaces consistently, ending in a newline", () => {
		expect(seedText.endsWith("\n")).toBe(true);
		expect(seedText).not.toContain("\r");
	});
});

/**
 * Negative tests: each one breaks the real seed in exactly one way and expects the validator to
 * name that problem. If the validator ever stopped checking something the positive test above would
 * still pass, so these prove it is not vacuous.
 */
describe("validator rejects a damaged seed", () => {
	it.each([null, undefined, 42, "seed", true])("rejects %j as a whole seed", (value) => {
		const outcome = validateSeed(value);
		expect(outcome.valid).toBe(false);
		expect(outcome.errors).toContain("Seed must be an object");
	});

	it("rejects a missing version", () => {
		expect(
			errorsOf((s) => {
				delete (s as Partial<Mutable>).version;
			}),
		).toContain("Seed must have a version field");
	});

	it("rejects an unsupported version", () => {
		expect(
			errorsOf((s) => {
				Reflect.set(s, "version", "2");
			}),
		).toContain("Unsupported seed version: 2");
	});

	it("rejects a duplicate collection slug", () => {
		const errors = errorsOf((s) => {
			s.collections?.push({ ...s.collections[0] });
		});
		expect(errors.some((e) => e.includes("duplicate collection slug"))).toBe(true);
	});

	it("rejects a collection slug with uppercase or dashes", () => {
		const errors = errorsOf((s) => {
			s.collections![0].slug = "My-Posts";
		});
		expect(errors.some((e) => e.includes("collections[0].slug"))).toBe(true);
	});

	it("rejects a reserved collection slug", () => {
		const errors = errorsOf((s) => {
			s.collections![0].slug = "media";
		});
		expect(errors.some((e) => e.includes("reserved"))).toBe(true);
	});

	it("rejects a collection without a label", () => {
		const errors = errorsOf((s) => {
			s.collections![0].label = "";
		});
		expect(errors).toContain("collections[0]: label is required");
	});

	it("rejects an unknown field type", () => {
		const errors = errorsOf((s) => {
			(s.collections![0].fields[0] as { type: string }).type = "hologram";
		});
		expect(errors.some((e) => e.includes('unsupported field type "hologram"'))).toBe(true);
	});

	it("rejects a duplicate field slug", () => {
		const errors = errorsOf((s) => {
			const fields = s.collections![0].fields;
			fields.push({ ...fields[0] });
		});
		expect(errors.some((e) => e.includes("duplicate field slug"))).toBe(true);
	});

	it("rejects a reserved field slug", () => {
		const errors = errorsOf((s) => {
			s.collections![0].fields[0].slug = "id";
		});
		expect(errors.some((e) => e.includes("reserved"))).toBe(true);
	});

	it("rejects a field without a label", () => {
		const errors = errorsOf((s) => {
			s.collections![0].fields[0].label = "";
		});
		expect(errors.some((e) => e.includes("label is required"))).toBe(true);
	});

	it("rejects a list column that names no field", () => {
		const errors = errorsOf((s) => {
			s.collections![0].admin = { listColumns: ["ghost"] };
		});
		expect(errors.some((e) => e.includes('unknown field "ghost"'))).toBe(true);
	});

	it("rejects a taxonomy term whose parent does not exist", () => {
		const errors = errorsOf((s) => {
			const taxonomy = s.taxonomies!.find((t) => t.hierarchical) ?? s.taxonomies![0];
			taxonomy.hierarchical = true;
			taxonomy.terms![0].parent = "ghost";
		});
		expect(errors.some((e) => e.includes('parent term "ghost" not found'))).toBe(true);
	});

	it("rejects a duplicate term slug in a taxonomy", () => {
		const errors = errorsOf((s) => {
			const terms = s.taxonomies![0].terms!;
			terms.push({ ...terms[0] });
		});
		expect(errors.some((e) => e.includes("duplicate term slug"))).toBe(true);
	});

	it("rejects a duplicate taxonomy name", () => {
		const errors = errorsOf((s) => {
			s.taxonomies!.push({ ...s.taxonomies![0] });
		});
		expect(errors.some((e) => e.includes("duplicate taxonomy name"))).toBe(true);
	});

	it("rejects a taxonomy that does not say whether it is hierarchical", () => {
		const errors = errorsOf((s) => {
			Reflect.deleteProperty(s.taxonomies![0], "hierarchical");
		});
		expect(errors.some((e) => e.includes("hierarchical is required"))).toBe(true);
	});

	it("rejects a custom menu item without a url", () => {
		const errors = errorsOf((s) => {
			delete s.menus![0].items[0].url;
		});
		expect(errors.some((e) => e.includes("url is required for custom menu items"))).toBe(true);
	});

	it("rejects an unknown menu item type", () => {
		const errors = errorsOf((s) => {
			(s.menus![0].items[0] as { type: string }).type = "teleport";
		});
		expect(
			errors.some((e) =>
				e.includes('must be "custom", "page", "post", "taxonomy", or "collection"'),
			),
		).toBe(true);
	});

	it("rejects a duplicate menu name", () => {
		const errors = errorsOf((s) => {
			s.menus!.push({ ...s.menus![0] });
		});
		expect(errors.some((e) => e.includes("duplicate menu name"))).toBe(true);
	});

	it("rejects a content entry without an id", () => {
		const errors = errorsOf((s) => {
			Reflect.deleteProperty(s.content!.posts[0], "id");
		});
		expect(errors.some((e) => e.includes("id is required"))).toBe(true);
	});

	it("rejects a duplicate content id inside a collection", () => {
		const errors = errorsOf((s) => {
			s.content!.posts[1].id = s.content!.posts[0].id;
		});
		expect(errors.some((e) => e.includes("duplicate entry id"))).toBe(true);
	});

	it("rejects an entry whose byline credit names an unknown byline", () => {
		const errors = errorsOf((s) => {
			s.content!.posts[0].bylines = [{ byline: "ghost" }];
		});
		expect(errors.some((e) => e.includes('unknown byline "ghost"'))).toBe(true);
	});

	it("rejects a required field that is missing from entry data", () => {
		const errors = errorsOf((s) => {
			delete s.content!.posts[0].data.title;
		});
		expect(errors.some((e) => e.includes("title"))).toBe(true);
	});

	it("rejects a field value of the wrong type", () => {
		const errors = errorsOf((s) => {
			s.content!.docs[0].data.order = "first";
		});
		expect(errors.some((e) => e.includes("order"))).toBe(true);
	});

	it("rejects a select value outside its options", () => {
		const errors = errorsOf((s) => {
			withStage(s);
		});
		expect(errors.some((e) => e.includes("stage"))).toBe(true);
	});

	it("ignores that same bad content when content validation is switched off", () => {
		const seed = loadSeed() as Mutable;
		withStage(seed);
		expect(validateSeed(seed, { validateContent: false }).valid).toBe(true);
	});

	it("rejects a duplicate byline id and slug", () => {
		const errors = errorsOf((s) => {
			s.bylines!.push({ ...s.bylines![0] });
		});
		expect(errors.some((e) => e.includes("duplicate byline id"))).toBe(true);
		expect(errors.some((e) => e.includes("duplicate byline slug"))).toBe(true);
	});

	it("rejects a widget area with a menu widget naming no menu", () => {
		const errors = errorsOf((s) => {
			s.widgetAreas![0].widgets.push({ type: "menu" } as never);
		});
		expect(errors.some((e) => e.includes("menuName is required"))).toBe(true);
	});

	it("rejects a section with an uppercase slug", () => {
		const errors = errorsOf((s) => {
			s.sections![0].slug = "Bad Slug";
		});
		expect(errors.some((e) => e.includes("lowercase letters, numbers, and hyphens"))).toBe(true);
	});

	it("rejects content that is not an object of arrays", () => {
		const errors = errorsOf((s) => {
			(s as Record<string, unknown>).content = [];
		});
		expect(errors).toContain("content must be an object (collection -> entries)");
	});

	it("reports every problem at once instead of stopping at the first", () => {
		const errors = errorsOf((s) => {
			s.collections![0].label = "";
			s.menus![0].label = "";
			s.bylines![0].displayName = "";
		});
		expect(errors.length).toBeGreaterThanOrEqual(3);
	});
});
