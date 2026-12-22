/* oxlint-disable vitest/prefer-strict-boolean-matchers -- it contradicts vitest/prefer-to-be-truthy, which flags `.toBe(true)` */
import { existsSync, readFileSync } from "node:fs";

import { describe, expect, it } from "vite-plus/test";

import { LOCALES, splitLocale } from "../../src/i18n/locale";
import { seedIn } from "../support/seed-locale";

interface Field {
	slug: string;
	label: string;
	type: string;
	required?: boolean;
	searchable?: boolean;
	validation?: { options?: string[] };
}
interface Collection {
	slug: string;
	label: string;
	labelSingular: string;
	supports: string[];
	fields: Field[];
}
interface Term {
	slug: string;
	label: string;
}
interface Taxonomy {
	name: string;
	label: string;
	labelSingular: string;
	locale?: string;
	translationOf?: string;
	collections?: string[];
	terms: Term[];
}
interface Entry {
	id: string;
	slug: string;
	locale?: string;
	status: string;
	data: Record<string, unknown>;
	bylines?: { byline: string; roleLabel?: string }[];
	taxonomies?: Record<string, string[] | undefined>;
}
interface PtNode {
	_type?: string;
	_key?: string;
	text?: string;
	children?: PtNode[];
	[key: string]: unknown;
}
interface Seed {
	$schema: string;
	version: string;
	meta: { name: string; description: string; author: string };
	settings: { title: string; tagline: string };
	collections: Collection[];
	taxonomies: Taxonomy[];
	bylines: { id: string; slug: string; displayName: string; isGuest?: boolean }[];
	menus: {
		name: string;
		locale?: string;
		label: string;
		items: { type: string; label: string; url: string }[];
	}[];
	widgetAreas: { name: string; widgets: { type: string; componentId?: string; title: string }[] }[];
	sections: { slug: string; title: string; keywords: string[]; content: PtNode[] }[];
	content: Record<string, Entry[]>;
}

const seed = JSON.parse(readFileSync("seed/seed.json", "utf8")) as Seed;
const entries = Object.entries(seed.content).flatMap(([collection, list]) =>
	list.map((entry) => ({ collection, entry })),
);
/** The checks on names and order hold inside one language: a translation shares its slug. */
const LANGUAGES = LOCALES.map((locale) => [locale, seedIn(seed, locale)] as const);
const collection = (slug: string) => seed.collections.find((c) => c.slug === slug);
const taxonomy = (name: string) => seed.taxonomies.find((t) => t.name === name);
const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/u;

/** Every Portable Text document in the seed: entry bodies, sections and footer widgets. */
const documents: { where: string; blocks: PtNode[] }[] = [
	...entries.flatMap(({ collection: c, entry }) =>
		Array.isArray(entry.data.content)
			? [{ where: `${c}/${entry.slug}`, blocks: entry.data.content as PtNode[] }]
			: [],
	),
	...seed.sections.map((s) => ({ where: `section/${s.slug}`, blocks: s.content })),
];

describe("seed: metadata", () => {
	it("is version 1 with a schema URL", () => {
		expect(seed.version).toBe("1");
		expect(seed.$schema).toMatch(/^https:\/\/.+seed\.schema\.json$/u);
	});

	it("names and describes the starter", () => {
		for (const value of Object.values(seed.meta)) {
			expect(value.trim().length).toBeGreaterThan(0);
		}
	});

	it("has a real title and tagline, not stock blog copy", () => {
		expect(seed.settings.title.trim()).not.toBe("");
		expect(seed.settings.tagline.trim()).not.toBe("");
		const copy = JSON.stringify(seed).toLowerCase();
		for (const stock of ["welcome to my blog", "stay tuned for more", "lorem ipsum"]) {
			expect(copy, `[${stock}]`).not.toContain(stock);
		}
	});
});

describe("seed: collections", () => {
	it("gives every collection labels and at least one field", () => {
		for (const c of seed.collections) {
			expect(c.label.trim(), `[${c.slug}]`).not.toBe("");
			expect(c.labelSingular.trim(), `[${c.slug}]`).not.toBe("");
			expect(c.fields.length, `[${c.slug}]`).toBeGreaterThan(0);
		}
	});

	it("uses snake_case for collections and fields", () => {
		for (const c of seed.collections) {
			expect(c.slug).toMatch(/^[a-z][a-z0-9_]*$/u);
			for (const f of c.fields) {
				expect(f.slug, `${c.slug}.${f.slug}`).toMatch(/^[a-z][a-z0-9_]*$/u);
			}
		}
	});

	it("only uses field types EmDash understands", () => {
		const known = new Set(["string", "text", "integer", "image", "portableText", "select"]);
		for (const c of seed.collections) {
			for (const f of c.fields) {
				expect(known.has(f.type), `${c.slug}.${f.slug}: ${f.type}`).toBeTruthy();
			}
		}
	});

	it("gives every select field a non-empty list of unique options", () => {
		for (const c of seed.collections) {
			for (const f of c.fields.filter((x) => x.type === "select")) {
				const options = f.validation?.options ?? [];
				expect(options.length, `${c.slug}.${f.slug}`).toBeGreaterThan(0);
				expect(new Set(options).size, `${c.slug}.${f.slug}`).toBe(options.length);
			}
		}
	});

	it("supports search exactly when a field is searchable", () => {
		for (const c of seed.collections) {
			const searchable = c.fields.some((f) => f.searchable);
			expect(c.supports.includes("search"), `[${c.slug}]`).toBe(searchable);
		}
	});

	it("gives every collection a portableText body, except the covers: a picture and nothing else", () => {
		for (const c of seed.collections.filter(({ slug }) => slug !== "series_covers")) {
			expect(
				c.fields.some((f) => f.slug === "content" && f.type === "portableText"),
				`[${c.slug}]`,
			).toBeTruthy();
		}
	});

	it("only the posts collection has an excerpt", () => {
		expect(collection("posts")?.fields.some((f) => f.slug === "excerpt")).toBeTruthy();
		for (const c of seed.collections.filter((x) => x.slug !== "posts")) {
			expect(
				c.fields.some((f) => f.slug === "excerpt"),
				`[${c.slug}]`,
			).toBeFalsy();
		}
	});
});

describe("seed: taxonomies and bylines", () => {
	it.each(LANGUAGES)(
		"has unique taxonomy names and unique term slugs within each (%s)",
		(_locale, local) => {
			const names = local.taxonomies.map((t) => t.name);
			expect(new Set(names).size).toBe(names.length);
			for (const t of local.taxonomies) {
				const slugs = t.terms.map((x) => x.slug);
				expect(new Set(slugs).size, `[${t.name}]`).toBe(slugs.length);
				for (const term of t.terms) {
					expect(term.slug, `${t.name}/${term.slug}`).toMatch(SLUG);
					expect(term.label.trim(), `${t.name}/${term.slug}`).not.toBe("");
				}
			}
		},
	);

	it("attaches taxonomies only to collections that exist", () => {
		for (const t of seed.taxonomies) {
			// A translated taxonomy takes its collections from the original.
			expect(t.translationOf ?? t.collections?.length, `[${t.name}]`).toBeTruthy();
			for (const slug of t.collections ?? []) {
				expect(collection(slug), `${t.name} -> ${slug}`).toBeDefined();
			}
		}
	});

	it("uses every taxonomy term on at least one entry", () => {
		const used = new Set<string>();
		for (const { entry } of entries) {
			for (const [name, terms = []] of Object.entries(entry.taxonomies ?? {})) {
				for (const term of terms) {
					used.add(`${name}/${term}`);
				}
			}
		}
		for (const t of seed.taxonomies) {
			for (const term of t.terms) {
				expect(used.has(`${t.name}/${term.slug}`), `${t.name}/${term.slug}`).toBeTruthy();
			}
		}
	});

	it("has unique, named bylines and marks guests explicitly", () => {
		const ids = seed.bylines.map((b) => b.id);
		const slugs = seed.bylines.map((b) => b.slug);
		expect(new Set(ids).size).toBe(ids.length);
		expect(new Set(slugs).size).toBe(slugs.length);
		for (const b of seed.bylines) {
			expect(b.displayName.trim(), `[${b.id}]`).not.toBe("");
			expect(b.slug, `[${b.id}]`).toMatch(SLUG);
		}
		expect(seed.bylines.some((b) => b.isGuest)).toBeTruthy();
	});
});

describe("seed: menus, widgets and sections", () => {
	const menuItems = seed.menus.flatMap((m) => m.items.map((item) => ({ menu: m.name, item })));

	/** Does a site-internal URL resolve to a page file (and, for [slug] routes, to a seeded entry)? */
	function resolves(url: string): boolean {
		const path = splitLocale(url).path.replace(/^\//u, "");
		if (path === "") {
			return existsSync("src/pages/index.astro");
		}
		if (existsSync(`src/pages/${path}.astro`) || existsSync(`src/pages/${path}/index.astro`)) {
			return true;
		}
		const parts = path.split("/");
		const slug = parts.pop() ?? "";
		const parent = parts.join("/");
		if (!existsSync(`src/pages/${parent}/[slug].astro`)) {
			return false;
		}
		const seeded = seed.content[parent] ?? [];
		return seeded.some((e) => e.slug === slug);
	}

	it("has a primary menu", () => {
		expect(seed.menus.some((m) => m.name === "primary")).toBeTruthy();
	});

	it.each(LANGUAGES)(
		"has unique menu names and unique labels within each menu (%s)",
		(_locale, local) => {
			const names = local.menus.map((m) => m.name);
			expect(new Set(names).size).toBe(names.length);
			for (const m of local.menus) {
				const labels = m.items.map((i) => i.label);
				expect(new Set(labels).size, `[${m.name}]`).toBe(labels.length);
			}
		},
	);

	it("only links to site-internal paths", () => {
		for (const { menu, item } of menuItems) {
			expect(item.type, `${menu}/${item.label}`).toBe("custom");
			expect(item.url, `${menu}/${item.label}`).toMatch(/^\/[^/\s]/u);
		}
	});

	it("only links to pages that exist", () => {
		for (const { menu, item } of menuItems) {
			expect(resolves(item.url), `${menu}/${item.label} -> ${item.url}`).toBeTruthy();
		}
	});

	it("has uniquely named widget areas with valid widgets", () => {
		const names = seed.widgetAreas.map((w) => w.name);
		expect(new Set(names).size).toBe(names.length);
		const invalid = seed.widgetAreas.flatMap((area) =>
			area.widgets
				.filter((w) =>
					w.type === "component"
						? !/^core:[a-z-]+$/u.test(w.componentId ?? "")
						: w.type !== "content",
				)
				.map((w) => `${area.name}/${w.title}`),
		);
		expect(invalid).toStrictEqual([]);
		expect(seed.widgetAreas.every((a) => a.widgets.length > 0)).toBeTruthy();
	});

	it("has uniquely slugged, keyworded reusable sections", () => {
		const slugs = seed.sections.map((s) => s.slug);
		expect(new Set(slugs).size).toBe(slugs.length);
		for (const s of seed.sections) {
			expect(s.title.trim(), `[${s.slug}]`).not.toBe("");
			expect(s.keywords.length, `[${s.slug}]`).toBeGreaterThan(0);
			expect(s.content.length, `[${s.slug}]`).toBeGreaterThan(0);
		}
	});
});

describe("seed: content entries", () => {
	it("only seeds collections that are defined", () => {
		for (const key of Object.keys(seed.content)) {
			expect(collection(key), `[${key}]`).toBeDefined();
		}
	});

	it("has globally unique ids and per-collection unique slugs", () => {
		const ids = entries.map((e) => e.entry.id);
		expect(new Set(ids).size).toBe(ids.length);
		for (const [name, list] of LANGUAGES.flatMap(([, local]) => Object.entries(local.content))) {
			const slugs = list.map((e) => e.slug);
			expect(new Set(slugs).size, `[${name}]`).toBe(slugs.length);
			for (const slug of slugs) {
				expect(slug, `${name}/${slug}`).toMatch(SLUG);
			}
		}
	});

	it("is either published or a draft, with at least one published entry per collection", () => {
		for (const { collection: c, entry } of entries) {
			expect(["published", "draft"], `${c}/${entry.slug}`).toContain(entry.status);
		}
		for (const [name, list] of Object.entries(seed.content)) {
			expect(
				list.some((e) => e.status === "published"),
				`[${name}]`,
			).toBeTruthy();
		}
	});

	it("only sets fields declared on its collection", () => {
		for (const { collection: c, entry } of entries) {
			const declared = new Set(collection(c)?.fields.map((f) => f.slug));
			for (const key of Object.keys(entry.data)) {
				expect(declared.has(key), `${c}/${entry.slug}.${key}`).toBeTruthy();
			}
		}
	});

	it("fills every required field with a non-empty value", () => {
		const missing = entries.flatMap(({ collection: c, entry }) =>
			(collection(c)?.fields ?? [])
				.filter((f) => f.required)
				.filter((f) => {
					const value = entry.data[f.slug];
					return value === undefined || (typeof value === "string" && value.trim() === "");
				})
				.map((f) => `${c}/${entry.slug}.${f.slug}`),
		);
		expect(missing).toStrictEqual([]);
	});

	it("never ships an empty or whitespace-only title, excerpt or summary", () => {
		const bad = entries.flatMap(({ collection: c, entry }) =>
			["title", "excerpt", "summary"]
				.filter((key) => {
					const value = entry.data[key];
					return value !== undefined && (typeof value !== "string" || value.trim() === "");
				})
				.map((key) => `${c}/${entry.slug}.${key}`),
		);
		expect(bad).toStrictEqual([]);
	});

	it("gives every post a title and an excerpt that reads as a short summary", () => {
		for (const entry of seed.content.posts) {
			expect(entry.data.title).toBeTypeOf("string");
			const excerpt = entry.data.excerpt as string;
			expect(excerpt.length, `[${entry.slug}]`).toBeGreaterThan(20);
			expect(excerpt.length, `[${entry.slug}]`).toBeLessThanOrEqual(220);
		}
	});

	it.each(LANGUAGES)("keeps titles unique within a collection (%s)", (_locale, local) => {
		for (const [name, list] of Object.entries(local.content)) {
			const titles = list.flatMap((e) => (typeof e.data.title === "string" ? [e.data.title] : []));
			expect(new Set(titles).size, `[${name}]`).toBe(titles.length);
		}
	});

	it("uses only declared select options", () => {
		const bad = entries.flatMap(({ collection: c, entry }) =>
			(collection(c)?.fields ?? [])
				.filter((f) => f.type === "select" && entry.data[f.slug] !== undefined)
				.filter((f) => !(f.validation?.options ?? []).includes(entry.data[f.slug] as string))
				.map((f) => `${c}/${entry.slug}.${f.slug}`),
		);
		expect(bad).toStrictEqual([]);
	});

	it("uses positive integers for integer fields", () => {
		for (const { collection: c, entry } of entries) {
			for (const f of collection(c)?.fields.filter((x) => x.type === "integer") ?? []) {
				const value = entry.data[f.slug];
				expect(Number.isInteger(value) && (value as number) > 0, `${c}/${entry.slug}`).toBeTruthy();
			}
		}
	});

	it("shapes image fields as media objects with an https URL, alt text and a filename", () => {
		const images = entries.flatMap(({ collection: c, entry }) => {
			const value = entry.data.featured_image as { $media?: Record<string, string> } | undefined;
			return value ? [{ where: `${c}/${entry.slug}`, media: value.$media }] : [];
		});
		expect(images.length).toBeGreaterThan(0);
		for (const { where, media } of images) {
			expect(media?.url, `[${where}]`).toMatch(/^https:\/\//u);
			expect((media?.alt ?? "").trim().length, `[${where}]`).toBeGreaterThan(5);
			expect(media?.filename, `[${where}]`).toMatch(/^[a-z0-9-]+\.(?:jpg|png|webp)$/u);
		}
		// A translation shows the picture of its original, so the count is per language.
		for (const [, local] of LANGUAGES) {
			const urls = Object.values(local.content).flatMap((list) =>
				list.flatMap((e) => {
					const image = e.data.featured_image as { $media?: { url: string } } | undefined;
					return image?.$media?.url ?? [];
				}),
			);
			expect(new Set(urls).size).toBe(urls.length);
		}
	});

	it("keeps URL fields as absolute https links", () => {
		const bad = seed.content.projects.flatMap((entry) =>
			["url", "repo"]
				.filter((key) => entry.data[key] !== undefined)
				.filter((key) => !/^https:\/\/\S+$/u.test(String(entry.data[key])))
				.map((key) => `${entry.slug}.${key}`),
		);
		expect(bad).toStrictEqual([]);
	});

	it.each(LANGUAGES)(
		"orders docs with a positive order unique inside each section (%s)",
		(_locale, local) => {
			const seen = new Set<string>();
			for (const doc of local.content.docs) {
				const key = `${doc.taxonomies?.section?.join(",")}:${String(doc.data.order)}`;
				expect(seen.has(key), `[${key}]`).toBeFalsy();
				seen.add(key);
			}
		},
	);

	it("keeps at least one draft so draft filtering stays exercised", () => {
		expect(entries.some(({ entry }) => entry.status === "draft")).toBeTruthy();
	});

	it("contains no date-like values that fail to parse", () => {
		const dates: string[] = [];
		const walk = (value: unknown, key = "") => {
			if (typeof value === "string" && /(?:date|_at|At)$/u.test(key)) {
				dates.push(value);
			} else if (Array.isArray(value)) {
				for (const item of value) {
					walk(item, key);
				}
			} else if (value && typeof value === "object") {
				for (const [k, v] of Object.entries(value)) {
					walk(v, k);
				}
			}
		};
		walk(seed.content);
		for (const date of dates) {
			expect(Number.isNaN(new Date(date).getTime()), `[${date}]`).toBeFalsy();
		}
	});
});

describe("seed: references between entries", () => {
	it("references only existing taxonomies, attached to the entry's collection", () => {
		for (const { collection: c, entry } of entries) {
			for (const name of Object.keys(entry.taxonomies ?? {})) {
				const t = taxonomy(name);
				expect(t, `${c}/${entry.slug} -> ${name}`).toBeDefined();
				expect(t?.collections, `${c}/${entry.slug} -> ${name}`).toContain(c);
			}
		}
	});

	it("references only existing terms, once each", () => {
		for (const { collection: c, entry } of entries) {
			for (const [name, terms = []] of Object.entries(entry.taxonomies ?? {})) {
				const known = new Set(taxonomy(name)?.terms.map((t) => t.slug));
				expect(new Set(terms).size, `${c}/${entry.slug}/${name}`).toBe(terms.length);
				for (const term of terms) {
					expect(known.has(term), `${c}/${entry.slug} -> ${name}/${term}`).toBeTruthy();
				}
			}
		}
	});

	it("gives every published post exactly one category", () => {
		for (const post of seed.content.posts.filter((p) => p.status === "published")) {
			expect(post.taxonomies?.category?.length, `[${post.slug}]`).toBe(1);
		}
	});

	it("references only existing bylines", () => {
		const ids = new Set(seed.bylines.map((b) => b.id));
		for (const { collection: c, entry } of entries) {
			for (const b of entry.bylines ?? []) {
				expect(ids.has(b.byline), `${c}/${entry.slug} -> ${b.byline}`).toBeTruthy();
			}
		}
	});

	it.each(LANGUAGES)(
		"keeps the series taxonomy to posts and lists parts in order (%s)",
		(_locale, local) => {
			const series = local.content.posts.filter((p) =>
				p.taxonomies?.series?.includes("emdash-from-scratch"),
			);
			expect(series.length).toBeGreaterThan(1);
			const parts = series.map((p) => /(?:Part |（)(\d+)/u.exec(p.data.title as string)?.[1]);
			expect(parts).toStrictEqual(parts.map((_, i) => String(i + 1)));
		},
	);
});

describe("seed: Portable Text bodies", () => {
	it("has a non-empty body for every document", () => {
		// Every entry with words has a body, and the sections and widgets have some too.
		const written = Object.entries(seed.content).filter(([name]) => name !== "series_covers");
		expect(documents.length).toBeGreaterThan(written.flatMap(([, list]) => list).length);
		for (const { where, blocks } of documents) {
			// The list of posts has a title and no introduction.
			expect(blocks.length > 0, `[${where}]`).toBe(where !== "pages/posts");
		}
	});

	it("gives every node a type and keeps keys unique inside a document", () => {
		for (const { where, blocks } of documents) {
			const keys = blocks.map((b) => b._key);
			expect(keys.every(Boolean), `[${where}]`).toBeTruthy();
			expect(new Set(keys).size, `[${where}]`).toBe(keys.length);
			for (const block of blocks) {
				expect(block._type).toBeTypeOf("string");
			}
		}
	});

	it("only uses block types the site can render", () => {
		const known = new Set(["block", "code", "callout", "linkcard"]);
		for (const { where, blocks } of documents) {
			for (const block of blocks) {
				expect(known.has(block._type ?? ""), `${where}: ${block._type}`).toBeTruthy();
			}
		}
	});

	it("only uses callout variants the blog-blocks plugin offers", () => {
		const variants = new Set(["note", "tip", "warning", "danger"]);
		for (const { where, blocks } of documents) {
			for (const block of blocks.filter((b) => b._type === "callout")) {
				expect(variants.has(block.variant as string), `[${where}]`).toBeTruthy();
				expect(String(block.body).trim(), `[${where}]`).not.toBe("");
			}
		}
	});

	it("gives text blocks a known style and non-empty span text", () => {
		const styles = new Set(["normal", "h2", "h3", "h4", "blockquote"]);
		for (const { where, blocks } of documents) {
			for (const block of blocks.filter((b) => b._type === "block")) {
				expect(styles.has(block.style as string), `${where}: ${String(block.style)}`).toBeTruthy();
				expect(block.children?.length, `[${where}]`).toBeGreaterThan(0);
				for (const span of block.children ?? []) {
					expect(span._type, `[${where}]`).toBe("span");
					expect(span.text).toBeTypeOf("string");
				}
			}
		}
	});

	it("gives code blocks code and a language Shiki loads", () => {
		const loaded = new Set([
			"ts",
			"tsx",
			"js",
			"jsx",
			"json",
			"jsonc",
			"bash",
			"shell",
			"css",
			"html",
			"python",
			"go",
			"rust",
			"yaml",
			"toml",
			"md",
			"mdx",
			"sql",
			"diff",
			"astro",
			"vue",
			"svelte",
			"graphql",
			"dockerfile",
			"ini",
		]);
		let count = 0;
		for (const { where, blocks } of documents) {
			for (const block of blocks.filter((b) => b._type === "code")) {
				count++;
				expect(String(block.code).trim(), `[${where}]`).not.toBe("");
				expect(
					loaded.has(block.language as string),
					`${where}: ${String(block.language)}`,
				).toBeTruthy();
			}
		}
		expect(count).toBeGreaterThan(0);
	});
});
