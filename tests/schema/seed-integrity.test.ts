import { describe, expect, it } from "vite-plus/test";

import { LOCALES } from "../../src/i18n/locale";
import { getHighlighter, resolveLanguage } from "../../src/utils/highlighter";
import { seedIn } from "../support/seed-locale";
import {
	allEntries,
	collectionOf,
	loadSeed,
	portableTextOf,
	seed,
	type PortableTextNode,
	type SeedEntry,
} from "./support/seed";
import { collectNodes } from "./support/site";

const KEBAB = /^[a-z0-9]+(?:-[a-z0-9]+)*$/u;
const entries = allEntries();
/** Slugs, titles and order are unique inside one language: a translation shares them. */
const LANGUAGES = LOCALES.map((locale) => [locale, seedIn(seed, locale)] as const);
/** Chinese says the same in about half the characters. */
const dense = ({ entry }: SeedEntry) => (entry.locale === "zh" ? 0.5 : 1);

/**
 * `_key`s that repeat within one array of objects (Portable Text only requires uniqueness per
 * array).
 */
function duplicateKeys(value: unknown): string[] {
	const dupes: string[] = [];
	const visit = (node: unknown) => {
		if (Array.isArray(node)) {
			const keys = node.flatMap((item: { _key?: unknown }) =>
				typeof item?._key === "string" ? [item._key] : [],
			);
			dupes.push(...keys.filter((key, i) => keys.indexOf(key) !== i));
			for (const item of node) {
				visit(item);
			}
		} else if (typeof node === "object" && node !== null) {
			for (const child of Object.values(node)) {
				visit(child);
			}
		}
	};
	visit(value);
	return dupes;
}
const label = ({ collection, entry }: SeedEntry) => `${collection}/${entry.slug ?? entry.id}`;
const termSlugs = (name: string) =>
	new Set(seed.taxonomies?.find((t) => t.name === name)?.terms?.map((x) => x.slug));
const part = (e: SeedEntry) => e.entry.taxonomies?.series?.[0];
const collections = seed.collections ?? [];
const taxonomies = seed.taxonomies ?? [];

describe("collections", () => {
	it("declares the five collections the site is built around, and the pictures of the series", () => {
		expect(collections.map((c) => c.slug).toSorted()).toStrictEqual([
			"docs",
			"notes",
			"pages",
			"posts",
			"projects",
			"series_covers",
		]);
	});

	it.each(collections.map((c) => [c.slug, c] as const))(
		"%s has singular and plural labels",
		(_slug, c) => {
			expect(c.label.length).toBeGreaterThan(0);
			expect(c.labelSingular?.length ?? 0).toBeGreaterThan(0);
			expect(c.labelSingular).not.toBe(c.label);
		},
	);

	// A cover is a picture and nothing else.
	it.each(collections.filter((c) => c.slug !== "series_covers").map((c) => [c.slug, c] as const))(
		"%s has a portableText content field",
		(_slug, c) => {
			expect(c.fields.some((f) => f.slug === "content" && f.type === "portableText")).toBe(true);
		},
	);

	it.each(collections.map((c) => [c.slug, c] as const))("%s has a title field", (_slug, c) => {
		expect(c.fields.some((f) => f.slug === "title" && f.type === "string")).toBe(true);
	});

	it.each(collections.map((c) => [c.slug, c] as const))("%s has unique field slugs", (_slug, c) => {
		const slugs = c.fields.map((f) => f.slug);
		expect(new Set(slugs).size).toBe(slugs.length);
	});

	it.each(
		collections.flatMap((c) =>
			c.fields.filter((f) => f.type === "select").map((f) => [`${c.slug}.${f.slug}`, f] as const),
		),
	)("select field %s lists distinct, non-empty options", (_name, field) => {
		const options = (field.validation as { options?: string[] } | undefined)?.options ?? [];
		expect(options.length).toBeGreaterThan(1);
		expect(new Set(options).size).toBe(options.length);
		for (const option of options) {
			expect(option).toMatch(KEBAB);
		}
	});

	it("enables search on every collection that has a public listing", () => {
		for (const slug of ["posts", "pages", "notes", "docs", "projects"]) {
			expect(collectionOf(slug)?.supports).toContain("search");
		}
	});

	it("only searches fields that exist and are text-like", () => {
		for (const c of collections) {
			for (const f of c.fields.filter((x) => x.searchable)) {
				expect(["string", "text", "portableText"], `${c.slug}.${f.slug}`).toContain(f.type);
			}
		}
	});
});

describe("entry identity", () => {
	it("has at least one entry in every collection", () => {
		for (const c of collections) {
			expect(seed.content?.[c.slug]?.length ?? 0, c.slug).toBeGreaterThan(0);
		}
	});

	it("has content only for declared collections", () => {
		const declared = new Set(collections.map((c) => c.slug));
		for (const key of Object.keys(seed.content ?? {})) {
			expect(declared.has(key), key).toBe(true);
		}
	});

	it("gives every entry a kebab-case slug", () => {
		for (const e of entries) {
			expect(e.entry.slug, label(e)).toMatch(KEBAB);
		}
	});

	it.each(LANGUAGES)("keeps slugs unique within each collection (%s)", (_locale, local) => {
		for (const [collection, list] of Object.entries(local.content ?? {})) {
			const slugs = list.map((e) => e.slug);
			expect(new Set(slugs).size, collection).toBe(slugs.length);
		}
	});

	it("keeps entry ids unique across the whole seed, not only per collection", () => {
		const ids = entries.map((e) => e.entry.id);
		expect(new Set(ids).size).toBe(ids.length);
	});

	it("keeps slugs short enough to read in a URL", () => {
		for (const e of entries) {
			expect(e.entry.slug?.length ?? 0, label(e)).toBeLessThanOrEqual(64);
		}
	});

	it("uses only known publication statuses", () => {
		for (const e of entries) {
			expect(["published", "draft"], label(e)).toContain(e.entry.status ?? "published");
		}
	});

	it("keeps at least one draft so unpublished handling is exercised", () => {
		expect(entries.some((e) => e.entry.status === "draft")).toBe(true);
	});

	it("never leaves a collection with only drafts", () => {
		for (const [collection, list] of Object.entries(seed.content ?? {})) {
			expect(
				list.some((e) => (e.status ?? "published") === "published"),
				collection,
			).toBe(true);
		}
	});

	it("only seeds drafts into collections that support drafts", () => {
		for (const e of entries.filter((x) => x.entry.status === "draft")) {
			expect(collectionOf(e.collection)?.supports, label(e)).toContain("drafts");
		}
	});
});

describe("entry data", () => {
	it("only stores fields the collection declares", () => {
		for (const e of entries) {
			const declared = new Set(collectionOf(e.collection)?.fields.map((f) => f.slug));
			for (const key of Object.keys(e.entry.data)) {
				expect(declared.has(key), `${label(e)}.${key}`).toBe(true);
			}
		}
	});

	it("provides every required field", () => {
		for (const e of entries) {
			for (const field of collectionOf(e.collection)?.fields.filter((f) => f.required) ?? []) {
				const value = e.entry.data[field.slug];
				expect(value, `${label(e)}.${field.slug}`).toBeDefined();
				expect(value, `${label(e)}.${field.slug}`).not.toBe("");
			}
		}
	});

	it("gives every published entry a non-trivial title when its collection has titled entries", () => {
		for (const e of entries.filter((x) => x.collection !== "notes")) {
			const title = e.entry.data.title;
			expect(title).toBeTypeOf("string");
			expect((title as string).trim(), label(e)).toBe(title);
			expect((title as string).length, label(e)).toBeGreaterThan(2 * dense(e));
			expect((title as string).length, label(e)).toBeLessThanOrEqual(90);
		}
	});

	it.each(LANGUAGES)("keeps titles unique within a collection (%s)", (_locale, local) => {
		for (const [collection, list] of Object.entries(local.content ?? {})) {
			const titles = list.flatMap((e) => (typeof e.data.title === "string" ? [e.data.title] : []));
			expect(new Set(titles).size, collection).toBe(titles.length);
		}
	});

	it("stores strings without leading or trailing whitespace", () => {
		for (const e of entries) {
			for (const [key, value] of Object.entries(e.entry.data)) {
				if (typeof value === "string") {
					expect(value, `${label(e)}.${key}`).toBe(value.trim());
				}
			}
		}
	});

	it("never leaves a string field empty", () => {
		for (const e of entries) {
			for (const [key, value] of Object.entries(e.entry.data)) {
				if (typeof value === "string") {
					expect(value.length, `${label(e)}.${key}`).toBeGreaterThan(0);
				}
			}
		}
	});

	it("keeps select values inside their declared options", () => {
		for (const e of entries) {
			for (const field of collectionOf(e.collection)?.fields.filter((f) => f.type === "select") ??
				[]) {
				const value = e.entry.data[field.slug];
				if (value === undefined) {
					continue;
				}
				const options = (field.validation as { options: string[] }).options;
				expect(options, `${label(e)}.${field.slug}`).toContain(value);
			}
		}
	});

	it.each(LANGUAGES)(
		"keeps docs ordered 1..n within each section, without gaps or duplicates (%s)",
		(_locale, local) => {
			const docs = (local.content?.docs ?? []).map((d) => ({
				section: d.taxonomies?.section?.[0],
				order: d.data.order,
			}));
			for (const { order } of docs) {
				expect(Number.isInteger(order)).toBe(true);
			}
			for (const [section, list] of Map.groupBy(docs, (d) => d.section)) {
				const orders = list.map((d) => d.order as number).toSorted((a, b) => a - b);
				expect(orders, String(section)).toStrictEqual(orders.map((_, i) => i + 1));
			}
		},
	);

	it("uses valid absolute URLs for url and repo fields", () => {
		for (const e of entries) {
			for (const key of ["url", "repo"]) {
				const value = e.entry.data[key];
				if (value === undefined) {
					continue;
				}
				expect(() => new URL(value as string), `${label(e)}.${key}`).not.toThrow();
				expect(new URL(value as string).protocol, `${label(e)}.${key}`).toBe("https:");
			}
		}
	});

	it("points project repos at a github repository path", () => {
		for (const e of entries.filter((x) => x.collection === "projects")) {
			const repo = e.entry.data.repo;
			if (typeof repo === "string") {
				expect(new URL(repo).pathname.split("/").filter(Boolean)).toHaveLength(2);
			}
		}
	});
});

describe("excerpts and summaries", () => {
	const described = entries.filter(
		(e) => typeof (e.entry.data.excerpt ?? e.entry.data.summary) === "string",
	);

	it("exist for posts, docs and projects", () => {
		for (const collection of ["posts", "docs", "projects"]) {
			expect(
				described.some((e) => e.collection === collection),
				collection,
			).toBe(true);
		}
	});

	it("stay within a length that fits cards and meta descriptions", () => {
		for (const e of described) {
			const text = (e.entry.data.excerpt ?? e.entry.data.summary) as string;
			expect(text.length, label(e)).toBeGreaterThanOrEqual(20 * dense(e));
			expect(text.length, label(e)).toBeLessThanOrEqual(160);
		}
	});

	it("are single-line sentences that end with punctuation", () => {
		for (const e of described.filter((x) => x.entry.status !== "draft")) {
			const text = (e.entry.data.excerpt ?? e.entry.data.summary) as string;
			expect(text, label(e)).not.toContain("\n");
			expect(text, label(e)).toMatch(/[.!?…。！？]$/u);
		}
	});

	it("do not just repeat the title", () => {
		for (const e of described) {
			const text = (e.entry.data.excerpt ?? e.entry.data.summary) as string;
			expect(text.toLowerCase(), label(e)).not.toBe(String(e.entry.data.title).toLowerCase());
		}
	});
});

describe("taxonomies", () => {
	it.each(LANGUAGES)("declares category, tag, series and section (%s)", (_locale, local) => {
		expect((local.taxonomies ?? []).map((t) => t.name).toSorted()).toStrictEqual([
			"category",
			"section",
			"series",
			"tag",
		]);
	});

	it("only attaches taxonomies to collections that exist", () => {
		const declared = new Set(collections.map((c) => c.slug));
		for (const t of taxonomies) {
			for (const c of t.collections ?? []) {
				expect(declared.has(c), `${t.name}→${c}`).toBe(true);
			}
		}
	});

	it("keeps term slugs kebab-case and unique within the taxonomy", () => {
		for (const t of taxonomies) {
			const slugs = (t.terms ?? []).map((x) => x.slug);
			expect(new Set(slugs).size, t.name).toBe(slugs.length);
			for (const slug of slugs) {
				expect(slug, `${t.name}/${slug}`).toMatch(KEBAB);
			}
		}
	});

	it("gives every term a label", () => {
		for (const t of taxonomies) {
			for (const term of t.terms ?? []) {
				expect(term.label?.length, `${t.name}/${term.slug}`).toBeGreaterThan(0);
			}
		}
	});

	it("only assigns taxonomies that exist", () => {
		const names = new Set(taxonomies.map((t) => t.name));
		for (const e of entries) {
			for (const name of Object.keys(e.entry.taxonomies ?? {})) {
				expect(names.has(name), `${label(e)}:${name}`).toBe(true);
			}
		}
	});

	it("only assigns terms that the taxonomy declares", () => {
		for (const e of entries) {
			for (const [name, slugs] of Object.entries(e.entry.taxonomies ?? {})) {
				for (const slug of slugs) {
					expect(termSlugs(name).has(slug), `${label(e)}:${name}/${slug}`).toBe(true);
				}
			}
		}
	});

	it("only assigns a taxonomy to entries in the collections it applies to", () => {
		for (const e of entries) {
			for (const name of Object.keys(e.entry.taxonomies ?? {})) {
				const applies = taxonomies.find((t) => t.name === name)?.collections ?? [];
				expect(applies, `${label(e)}:${name}`).toContain(e.collection);
			}
		}
	});

	it("uses every declared term at least once, so no term page is empty", () => {
		for (const t of taxonomies) {
			for (const term of t.terms ?? []) {
				const used = entries.some(
					(e) =>
						e.collection !== "series_covers" && e.entry.taxonomies?.[t.name]?.includes(term.slug),
				);
				expect(used, `${t.name}/${term.slug}`).toBe(true);
			}
		}
	});

	it("lets each published post carry one category", () => {
		for (const e of entries.filter((x) => x.collection === "posts" && x.entry.status !== "draft")) {
			expect(e.entry.taxonomies?.category?.length, label(e)).toBe(1);
		}
	});

	it("puts a docs entry in exactly one section", () => {
		for (const e of entries.filter((x) => x.collection === "docs")) {
			expect(e.entry.taxonomies?.section?.length, label(e)).toBe(1);
		}
	});
});

describe("series", () => {
	const members = entries.filter((e) => e.collection === "posts" && part(e) !== undefined);

	it("has a cover for every series, each on one entry of its own", () => {
		const covers = entries.filter((e) => e.collection === "series_covers");
		const all = taxonomies.find((t) => t.name === "series" && !t.locale)?.terms ?? [];
		expect(covers.map((e) => String(e.entry.taxonomies?.series)).toSorted()).toStrictEqual(
			all.map((term) => term.slug).toSorted(),
		);
	});

	it("has at least two parts in every series, otherwise it is not a series", () => {
		const bySeries = Map.groupBy(members, (e) => part(e));
		for (const [name, list] of bySeries) {
			expect(list.length, String(name)).toBeGreaterThanOrEqual(2);
		}
	});

	it.each(LOCALES)("numbers parts consecutively in the order they are written (%s)", (locale) => {
		const parts = members.filter(
			(e) => (e.entry.locale ?? "en") === locale && part(e) === "emdash-from-scratch",
		);
		expect(parts.length).toBeGreaterThan(1);
		for (const [index, e] of parts.entries()) {
			const number = /(?:Part |（)(\d+)/u.exec(e.entry.data.title as string)?.[1];
			expect(number, label(e)).toBe(String(index + 1));
		}
	});
});

describe("bylines", () => {
	const bylines = seed.bylines ?? [];

	it("has unique ids and slugs", () => {
		expect(new Set(bylines.map((b) => b.id)).size).toBe(bylines.length);
		expect(new Set(bylines.map((b) => b.slug)).size).toBe(bylines.length);
	});

	it("only credits declared bylines", () => {
		const ids = new Set(bylines.map((b) => b.id));
		for (const e of entries) {
			for (const credit of e.entry.bylines ?? []) {
				expect(ids.has(credit.byline), label(e)).toBe(true);
			}
		}
	});

	it("never credits the same byline twice on one entry", () => {
		for (const e of entries) {
			const credited = (e.entry.bylines ?? []).map((c) => c.byline);
			expect(new Set(credited).size, label(e)).toBe(credited.length);
		}
	});

	it("credits bylines only on collections that show them", () => {
		for (const e of entries.filter((x) => (x.entry.bylines ?? []).length > 0)) {
			expect(e.collection, label(e)).toBe("posts");
		}
	});

	it("marks guest bylines explicitly and keeps a role label on credited guests", () => {
		const guests = new Set(bylines.filter((b) => b.isGuest).map((b) => b.id));
		for (const e of entries) {
			for (const credit of e.entry.bylines ?? []) {
				if (guests.has(credit.byline)) {
					expect(credit.roleLabel?.length, label(e)).toBeGreaterThan(0);
				}
			}
		}
	});
});

describe("portable Text content", () => {
	const withContent = entries.map((e) => ({
		e,
		nodes: portableTextOf(e.entry, collectionOf(e.collection)),
	}));

	it("has content for every entry in a collection whose content is required", () => {
		for (const { e, nodes } of withContent) {
			const field = collectionOf(e.collection)?.fields.find((f) => f.slug === "content");
			if (field?.required) {
				expect(nodes.length, label(e)).toBeGreaterThan(0);
			}
		}
	});

	it("gives every block a unique _key among its siblings", () => {
		for (const { e, nodes } of withContent) {
			expect(duplicateKeys(nodes), label(e)).toStrictEqual([]);
		}
	});

	it("gives every block a _key at all", () => {
		for (const { e, nodes } of withContent) {
			for (const node of nodes) {
				expect(node._key?.length ?? 0, label(e)).toBeGreaterThan(0);
			}
		}
	});

	it("only uses block types the site can render", () => {
		const renderable = new Set([
			"block",
			"span",
			"code",
			"callout",
			"youtube",
			"linkcard",
			"button",
			"image",
			"link",
		]);
		for (const { e, nodes } of withContent) {
			for (const node of collectNodes(nodes)) {
				expect(renderable.has(node._type), `${label(e)}:${node._type}`).toBe(true);
			}
		}
	});

	it("only uses block styles Prose styles", () => {
		const allowed = new Set(["normal", "h2", "h3", "h4", "blockquote"]);
		for (const { e, nodes } of withContent) {
			for (const node of nodes.filter((n) => n._type === "block")) {
				expect(allowed.has(String(node.style)), `${label(e)}:${String(node.style)}`).toBe(true);
			}
		}
	});

	it("gives every text block at least one span with text", () => {
		for (const { e, nodes } of withContent) {
			for (const node of nodes.filter((n) => n._type === "block")) {
				const text = (node.children as { text?: string }[]).map((c) => c.text ?? "").join("");
				expect(text.trim().length, `${label(e)}:${node._key}`).toBeGreaterThan(0);
			}
		}
	});

	it("references only mark definitions that exist", () => {
		for (const { e, nodes } of withContent) {
			for (const node of nodes.filter((n) => n._type === "block")) {
				const defined = new Set(
					(node.markDefs as { _key: string }[] | undefined)?.map((d) => d._key),
				);
				const decorators = new Set(["strong", "em", "code", "underline", "strike-through"]);
				for (const child of node.children as { marks?: string[] }[]) {
					for (const mark of child.marks ?? []) {
						expect(decorators.has(mark) || defined.has(mark), `${label(e)}:${mark}`).toBe(true);
					}
				}
			}
		}
	});

	it("does not skip heading levels", () => {
		for (const { e, nodes } of withContent) {
			const levels = nodes
				.filter((n) => /^h\d$/u.test(String(n.style)))
				.map((n) => Number(String(n.style).slice(1)));
			for (let i = 1; i < levels.length; i++) {
				expect(levels[i] - levels[i - 1], label(e)).toBeLessThanOrEqual(1);
			}
			if (levels.length > 0) {
				expect(levels[0], label(e)).toBeGreaterThanOrEqual(2);
			}
		}
	});

	it("never uses an h1, which the page title already provides", () => {
		for (const { nodes } of withContent) {
			expect(nodes.some((n) => n.style === "h1")).toBe(false);
		}
	});

	it("declares a known language on every code block, and the highlighter knows it", async () => {
		const highlighter = await getHighlighter();
		const codeBlocks = withContent.flatMap(({ e, nodes }) =>
			nodes.filter((n) => n._type === "code").map((n) => ({ e, n })),
		);
		expect(codeBlocks.length).toBeGreaterThan(0);
		for (const { e, n } of codeBlocks) {
			expect(n.language).toBeTypeOf("string");
			expect(
				resolveLanguage(highlighter, n.language as string),
				`${label(e)}:${String(n.language)}`,
			).not.toBe("text");
			expect((n.code as string).trim().length, label(e)).toBeGreaterThan(0);
		}
	});

	it("only uses callout variants the plugin offers", () => {
		const variants = new Set(["note", "tip", "warning", "danger"]);
		const callouts = withContent.flatMap(({ e, nodes }) =>
			nodes.filter((n) => n._type === "callout").map((n) => ({ e, n })),
		);
		expect(callouts.length).toBeGreaterThan(0);
		for (const { e, n } of callouts) {
			expect(variants.has(String(n.variant)), label(e)).toBe(true);
			expect(typeof n.body === "string" ? n.body.length : 0, label(e)).toBeGreaterThan(0);
		}
	});

	it("keeps the first block of a post a paragraph, not a heading", () => {
		for (const { e, nodes } of withContent.filter(
			(x) => x.e.collection === "posts" && x.e.entry.status !== "draft",
		)) {
			expect(nodes[0]?.style, label(e)).toBe("normal");
		}
	});

	it("gives each long post at least one heading for the table of contents", () => {
		for (const { e, nodes } of withContent.filter(
			(x) => x.e.collection === "posts" && x.e.entry.status !== "draft",
		)) {
			const words = nodes
				.flatMap((n) => (n.children as { text?: string }[] | undefined) ?? [])
				.map((c) => c.text ?? "")
				.join(" ")
				.split(/\s+/u).length;
			if (words > 250) {
				expect(
					nodes.some((n) => /^h[23]$/u.test(String(n.style))),
					label(e),
				).toBe(true);
			}
		}
	});
});

describe("images", () => {
	const imageFields = entries.flatMap((e) =>
		(collectionOf(e.collection)?.fields.filter((f) => f.type === "image") ?? []).flatMap((f) => {
			const value = e.entry.data[f.slug] as { $media?: Record<string, unknown> } | undefined;
			return value ? [{ e, field: f.slug, media: value.$media }] : [];
		}),
	);

	it("seeds at least one image so the checks below are exercised", () => {
		expect(imageFields.length).toBeGreaterThan(3);
	});

	it("describes every image with meaningful alt text", () => {
		for (const { e, field, media } of imageFields) {
			const alt = media?.alt;
			expect(alt).toBeTypeOf("string");
			expect((alt as string).trim().length, `${label(e)}.${field}`).toBeGreaterThanOrEqual(8);
			expect(alt, `${label(e)}.${field}`).not.toMatch(/^(image|photo|picture|img)\b/iu);
			expect(alt, `${label(e)}.${field}`).not.toMatch(/\.(jpe?g|png|webp|gif)$/iu);
		}
	});

	it("loads every image over https", () => {
		for (const { e, field, media } of imageFields) {
			expect(new URL(String(media?.url)).protocol, `${label(e)}.${field}`).toBe("https:");
		}
	});

	it("names every image file with an image extension", () => {
		for (const { e, field, media } of imageFields) {
			expect(String(media?.filename), `${label(e)}.${field}`).toMatch(/\.(jpe?g|png|webp)$/iu);
		}
	});

	it("gives distinct images distinct alt text", () => {
		const alts = imageFields.map((i) => i.media?.alt);
		expect(new Set(alts).size).toBe(alts.length);
	});

	it("gives every published post a featured image except drafts", () => {
		for (const e of entries.filter(
			(x) => x.collection === "posts" && x.entry.status !== "draft" && !x.entry.taxonomies?.series,
		)) {
			expect(e.entry.data.featured_image, label(e)).toBeDefined();
		}
	});
});

describe("negative self-tests for the integrity helpers", () => {
	it("a mutated copy is independent of the shared seed", () => {
		const copy = loadSeed();
		copy.content!.posts[0].data.title = "mutated";
		expect(seed.content!.posts[0].data.title).not.toBe("mutated");
	});

	it("duplicateKeys flags a repeated key and ignores the same key in different arrays", () => {
		expect(duplicateKeys([{ _key: "a" }, { _key: "a" }])).toStrictEqual(["a"]);
		expect(duplicateKeys([{ _key: "a", children: [{ _key: "a" }] }])).toStrictEqual([]);
		expect(duplicateKeys([{ _key: "a", children: [{ _key: "b" }, { _key: "b" }] }])).toStrictEqual([
			"b",
		]);
	});

	it("collectNodes sees nodes nested inside callouts and spans", () => {
		const node: PortableTextNode = { _type: "callout", children: [{ _type: "span", _key: "a" }] };
		expect(collectNodes([node]).map((n) => n._type)).toStrictEqual(["callout", "span"]);
	});
});
