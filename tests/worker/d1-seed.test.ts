import { env } from "cloudflare:workers";
import { MIGRATION_NAMES, getMigrationStatus, runMigrations } from "emdash/db";
import { applySeed } from "emdash/seed";
import { afterAll, beforeAll, describe, expect, it } from "vite-plus/test";

import { columnNames, migrateAndSeed, openDb, rows, scalar, seed, tableNames } from "./support/d1";

const db = openDb();
let first: Awaited<ReturnType<typeof migrateAndSeed>>;

interface Row {
	id: string;
	slug: string;
	locale: string;
	status: string;
	title: string | null;
	featured_image: string | null;
	excerpt: string | null;
	content: string | null;
	published_at: string | null;
}

beforeAll(async () => {
	first = await migrateAndSeed(db);
});

afterAll(async () => {
	await db.destroy();
});

const collectionSlugs = (seed.collections ?? []).map((c) => c.slug);

describe("migrations on a fresh D1 database", () => {
	it("runs without error and reports what it applied", () => {
		expect(first.migrated.applied.length).toBeGreaterThan(0);
	});

	it("applies exactly the migrations EmDash ships, in order", () => {
		expect(first.migrated.applied).toStrictEqual([...MIGRATION_NAMES]);
	});

	it("reports no pending migrations afterwards", async () => {
		const status = await getMigrationStatus(db);
		expect(status.pending).toStrictEqual([]);
		expect(status.applied).toHaveLength(MIGRATION_NAMES.length);
	});

	it("is idempotent: a second run applies nothing", async () => {
		const again = await runMigrations(db);
		expect(again.applied).toStrictEqual([]);
	});

	it("creates the core system tables", async () => {
		const tables = await tableNames();
		for (const table of [
			"taxonomies",
			"content_taxonomies",
			"options",
			"_emdash_menu_items",
			"_emdash_menus",
		]) {
			expect(tables).toContain(table);
		}
	});

	it("creates a content table for every collection in the seed", async () => {
		const tables = await tableNames();
		for (const slug of collectionSlugs) {
			expect(tables).toContain(`ec_${slug}`);
		}
	});
});

describe("seed application", () => {
	it("creates every collection and field the seed declares", () => {
		expect(first.applied.collections.created).toBe(collectionSlugs.length);
		const declaredFields = (seed.collections ?? []).reduce((n, c) => n + c.fields.length, 0);
		expect(first.applied.fields.created).toBe(declaredFields);
	});

	it("inserts one content row per seed entry", () => {
		const declared = Object.values(seed.content ?? {}).reduce(
			(n, entries) => n + entries.length,
			0,
		);
		expect(first.applied.content.created).toBe(declared);
	});

	it("skips media downloads when asked to", () => {
		expect(first.applied.media.skipped).toBeGreaterThan(0);
		expect(first.applied.media.created).toBe(0);
	});

	it.each(collectionSlugs)("stores the declared number of rows for %s", async (slug) => {
		const declared = seed.content?.[slug]?.length ?? 0;
		await expect(scalar(`SELECT COUNT(*) FROM ec_${slug}`)).resolves.toBe(declared);
	});

	it.each(collectionSlugs)("has one column per declared field in ec_%s", async (slug) => {
		const columns = await columnNames(`ec_${slug}`);
		const collection = seed.collections?.find((c) => c.slug === slug);
		for (const field of collection?.fields ?? []) {
			expect(columns).toContain(field.slug);
		}
		for (const system of ["id", "slug", "status", "created_at", "published_at"]) {
			expect(columns).toContain(system);
		}
	});

	it("keeps every seeded slug unique within its collection and language", async () => {
		for (const slug of collectionSlugs) {
			const dupes = await rows(
				`SELECT slug, COUNT(*) c FROM ec_${slug} GROUP BY slug, locale HAVING c > 1`,
			);
			expect(dupes).toStrictEqual([]);
		}
	});

	it("round-trips every seeded slug and title exactly", async () => {
		for (const [collection, entries] of Object.entries(seed.content ?? {})) {
			const stored = await rows<Row>(`SELECT slug, locale, title FROM ec_${collection}`);
			const bySlug = new Map(stored.map((r) => [`${r.locale}/${r.slug}`, r.title]));
			for (const entry of entries) {
				expect(
					bySlug.get(`${entry.locale ?? "en"}/${entry.slug}`),
					`${collection}/${entry.slug}`,
				).toBe(entry.data.title ?? null);
			}
		}
	});

	it("honours the status declared in the seed", async () => {
		for (const [collection, entries] of Object.entries(seed.content ?? {})) {
			const stored = await rows<Row>(`SELECT slug, locale, status FROM ec_${collection}`);
			for (const entry of entries) {
				const row = stored.find(
					(r) => r.slug === entry.slug && r.locale === (entry.locale ?? "en"),
				);
				expect(row?.status, `${collection}/${entry.slug}`).toBe(entry.status ?? "published");
			}
		}
	});

	it("gives every row a unique ULID-shaped id", async () => {
		const ids: string[] = [];
		for (const slug of collectionSlugs) {
			const found = await rows<{ id: string }>(`SELECT id FROM ec_${slug}`);
			ids.push(...found.map((r) => r.id));
		}
		expect(new Set(ids).size).toBe(ids.length);
		for (const id of ids) {
			expect(id).toMatch(/^[0-9A-HJKMNP-TV-Z]{26}$/u);
		}
	});

	it("stores Portable Text as JSON that parses back to the seed blocks", async () => {
		let compared = 0;
		for (const [collection, all] of Object.entries(seed.content ?? {})) {
			// The covers of the series have no body, and no column for one.
			const entries = all.filter((entry) => Array.isArray(entry.data.content));
			if (entries.length === 0) {
				continue;
			}
			const stored = await rows<Row>(
				`SELECT slug, locale, content FROM ec_${collection} WHERE content IS NOT NULL`,
			);
			for (const entry of entries) {
				const row = stored.find(
					(r) => r.slug === entry.slug && r.locale === (entry.locale ?? "en"),
				);
				const parsed = JSON.parse(row?.content ?? "null") as { _type: string }[];
				expect(
					parsed.map((b) => b._type),
					`${collection}/${entry.slug}`,
				).toStrictEqual((entry.data.content as { _type: string }[]).map((b) => b._type));
				compared++;
			}
		}
		expect(compared).toBeGreaterThan(0);
	});

	it("keeps callout blocks intact through storage", async () => {
		const posts = await rows<Row>(
			"SELECT slug, content FROM ec_posts WHERE content LIKE '%callout%'",
		);
		expect(posts.length).toBeGreaterThan(0);
		for (const post of posts) {
			const blocks = JSON.parse(post.content ?? "[]") as { _type: string; variant?: string }[];
			const callouts = blocks.filter((b) => b._type === "callout");
			expect(callouts.length).toBeGreaterThan(0);
			for (const c of callouts) {
				expect(["tip", "note", "warning"]).toContain(c.variant);
			}
		}
	});

	it("stores featured images as JSON with an alt text", async () => {
		const images = await rows<Row>(
			"SELECT slug, featured_image FROM ec_posts WHERE featured_image IS NOT NULL",
		);
		expect(images.length).toBeGreaterThan(0);
		for (const row of images) {
			const image = JSON.parse(row.featured_image ?? "{}") as { src?: string; alt?: string };
			expect(image.src?.length, row.slug).toBeGreaterThan(0);
			expect(image.alt?.trim().length, row.slug).toBeGreaterThan(0);
		}
	});

	it("writes site settings into options", async () => {
		const title = await scalar<string>("SELECT value FROM options WHERE name = 'site:title'");
		expect(JSON.parse(title)).toBe(seed.settings?.title);
		const tagline = await scalar<string>("SELECT value FROM options WHERE name = 'site:tagline'");
		expect(JSON.parse(tagline)).toBe(seed.settings?.tagline);
	});
});

describe("taxonomies and menus", () => {
	it("creates every taxonomy term the seed declares", async () => {
		for (const taxonomy of seed.taxonomies ?? []) {
			const stored = await rows<{ name: string; slug: string }>(
				"SELECT name, slug FROM taxonomies WHERE name = ?",
				taxonomy.name,
			);
			const slugs = new Set(stored.map((t) => t.slug));
			for (const term of taxonomy.terms ?? []) {
				expect(slugs.has(term.slug), `${taxonomy.name}/${term.slug}`).toBe(true);
			}
		}
	});

	it("registers each taxonomy definition for the collections it applies to", async () => {
		const defs = await rows<{ name: string }>("SELECT name FROM _emdash_taxonomy_defs");
		for (const taxonomy of seed.taxonomies ?? []) {
			expect(defs.map((d) => d.name)).toContain(taxonomy.name);
		}
	});

	it("attaches terms to the entries that name them", async () => {
		const assignments = await scalar("SELECT COUNT(*) FROM content_taxonomies");
		const declared = Object.values(seed.content ?? {})
			.flat()
			// Translations share the terms of their original.
			.filter((e) => !e.translationOf)
			.reduce(
				(n, e) => n + Object.values(e.taxonomies ?? {}).reduce((m, terms) => m + terms.length, 0),
				0,
			);
		expect(assignments).toBe(declared);
	});

	it.each(["en", "zh"])("creates the primary menu with its items in order (%s)", async (locale) => {
		const menu = seed.menus?.find((m) => m.name === "primary" && (m.locale ?? "en") === locale);
		expect(menu).toBeDefined();
		const items = await rows<{ label: string; custom_url: string | null; sort_order: number }>(
			`SELECT i.label, i.custom_url, i.sort_order FROM _emdash_menu_items i
			 JOIN _emdash_menus m ON m.id = i.menu_id WHERE m.name = 'primary' AND m.locale = '${locale}' ORDER BY i.sort_order`,
		);
		expect(items.map((i) => i.label)).toStrictEqual((menu?.items ?? []).map((i) => i.label));
	});

	it("creates the declared bylines", async () => {
		expect(first.applied.bylines.created).toBe(seed.bylines?.length ?? 0);
		await expect(scalar("SELECT COUNT(*) FROM _emdash_bylines")).resolves.toBe(
			seed.bylines?.length ?? 0,
		);
	});
});

describe("widgets", () => {
	it("stores widget options under component_props, which only works because the seed uses `props`", async () => {
		const widgets = await rows<{ component_id: string; component_props: string | null }>(
			"SELECT component_id, component_props FROM _emdash_widgets WHERE component_props IS NOT NULL",
		);
		const byId = new Map(
			widgets.map((w) => [w.component_id, JSON.parse(w.component_props ?? "null")]),
		);
		expect(byId.get("core:recent-posts")).toStrictEqual({ count: 5, showDate: true });
		expect(byId.get("core:archives")).toStrictEqual({ type: "monthly", limit: 6 });
	});

	it("creates every declared widget in its area", async () => {
		for (const area of seed.widgetAreas ?? []) {
			const count = await scalar(
				"SELECT COUNT(*) FROM _emdash_widgets w JOIN _emdash_widget_areas a ON a.id = w.area_id WHERE a.name = ?",
				area.name,
			);
			expect(count, area.name).toBe(area.widgets.length);
		}
	});
});

describe("full-text search over seeded content", () => {
	it("keeps the search index tables alongside the content tables", async () => {
		const tables = await tableNames();
		expect(tables.some((t) => t.startsWith("_emdash_fts_"))).toBe(true);
	});
});

describe("re-applying the seed", () => {
	it("creates no duplicate content", async () => {
		const before = await scalar("SELECT COUNT(*) FROM ec_posts");
		const again = await applySeed(db, seed, { includeContent: true, skipMediaDownload: true });
		expect(again.content.created).toBe(0);
		await expect(scalar("SELECT COUNT(*) FROM ec_posts")).resolves.toBe(before);
	});

	it("creates no duplicate collections or fields", async () => {
		const again = await applySeed(db, seed, { skipMediaDownload: true });
		expect(again.collections.created).toBe(0);
		expect(again.fields.created).toBe(0);
	});
});

describe("database constraints", () => {
	it("rejects a second row with an existing slug and locale", async () => {
		const [existing] = await rows<Row>("SELECT slug FROM ec_posts LIMIT 1");
		const insert = env.DB.prepare(
			"INSERT INTO ec_posts (id, slug, status, title) VALUES ('01ARZ3NDEKTSV4RRFFQ69G5FAV', ?, 'draft', 'dupe')",
		).bind(existing?.slug);
		await expect(insert.run()).rejects.toThrow(/UNIQUE|constraint/iu);
	});
});
