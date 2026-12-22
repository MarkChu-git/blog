import { describe, expect, it } from "vite-plus/test";

import { ROUTES } from "../e2e/routes";
import { seedIn } from "../support/seed-locale";
import { seed } from "./support/seed";
import { pageRoutes } from "./support/site";

/**
 * Snapshots of the site's structure. They exist so that a change to the schema, the taxonomies, the
 * menus or the URL space shows up as a reviewable diff instead of slipping through. Update them
 * deliberately with `vp test run -u`.
 */
const english = seedIn(seed);

describe("structure snapshots", () => {
	it("collections and their fields", () => {
		const summary = (seed.collections ?? []).map((c) => ({
			slug: c.slug,
			supports: c.supports,
			fields: c.fields.map((f) => `${f.slug}:${f.type}${f.required ? "!" : ""}`),
		}));
		expect(summary).toMatchSnapshot();
	});

	it("taxonomies and their terms", () => {
		const summary = (english.taxonomies ?? []).map((t) => ({
			name: t.name,
			hierarchical: t.hierarchical,
			collections: t.collections,
			terms: (t.terms ?? []).map((term) => term.slug),
		}));
		expect(summary).toMatchSnapshot();
	});

	it("menus", () => {
		expect(
			(seed.menus ?? []).map((m) => ({
				name: m.name,
				locale: m.locale ?? "en",
				items: m.items.map((i) => `${i.label} → ${i.url}`),
			})),
		).toMatchInlineSnapshot(`
			[
			  {
			    "items": [
			      "Writing → /posts",
			      "Notes → /notes",
			      "Series → /series",
			      "About → /pages/about",
			    ],
			    "locale": "en",
			    "name": "primary",
			  },
			  {
			    "items": [
			      "文章 → /zh/posts",
			      "随想 → /zh/notes",
			      "专题 → /zh/series",
			      "关于 → /zh/pages/about",
			    ],
			    "locale": "zh",
			    "name": "primary",
			  },
			]
		`);
	});

	it("entries per collection by status", () => {
		const counts = Object.fromEntries(
			Object.entries(seed.content ?? {}).map(([collection, entries]) => [
				collection,
				{
					published: entries.filter((e) => e.status !== "draft" && !e.locale).length,
					chinese: entries.filter((e) => e.locale === "zh").length,
					draft: entries.filter((e) => e.status === "draft").length,
				},
			]),
		);
		expect(counts).toMatchInlineSnapshot(`
			{
			  "docs": {
			    "chinese": 3,
			    "draft": 0,
			    "published": 3,
			  },
			  "notes": {
			    "chinese": 8,
			    "draft": 0,
			    "published": 8,
			  },
			  "pages": {
			    "chinese": 6,
			    "draft": 0,
			    "published": 5,
			  },
			  "posts": {
			    "chinese": 6,
			    "draft": 1,
			    "published": 10,
			  },
			  "projects": {
			    "chinese": 2,
			    "draft": 0,
			    "published": 2,
			  },
			  "series_covers": {
			    "chinese": 0,
			    "draft": 0,
			    "published": 2,
			  },
			}
		`);
	});

	it("page route patterns", () => {
		expect(pageRoutes().map((p) => p.pattern)).toMatchInlineSnapshot(`
			[
			  "/404",
			  "/archive",
			  "/category/[slug]",
			  "/docs/[slug]",
			  "/docs",
			  "/",
			  "/notes",
			  "/og/[collection]/[slug].jpg",
			  "/og/site.jpg",
			  "/pages/[slug]",
			  "/posts/[slug]",
			  "/posts",
			  "/projects/[slug]",
			  "/projects",
			  "/rss.xml",
			  "/search",
			  "/series/[slug]",
			  "/series",
			  "/tag/[slug]",
			  "/zh/search.json",
			]
		`);
	});

	it("the e2e route matrix", () => {
		expect(ROUTES).toMatchSnapshot();
	});

	it("widget areas", () => {
		expect(
			(seed.widgetAreas ?? []).map((a) => ({
				name: a.name,
				widgets: a.widgets.map((w) => w.componentId ?? w.type),
			})),
		).toMatchInlineSnapshot(`
			[
			  {
			    "name": "sidebar",
			    "widgets": [
			      "core:search",
			      "core:categories",
			      "core:tags",
			      "core:recent-posts",
			      "core:archives",
			    ],
			  },
			  {
			    "name": "footer",
			    "widgets": [
			      "content",
			    ],
			  },
			]
		`);
	});

	it("reusable sections", () => {
		expect((seed.sections ?? []).map((s) => `${s.slug} (${s.source})`)).toMatchInlineSnapshot(`
			[
			  "newsletter-signup (theme)",
			  "about-author (theme)",
			]
		`);
	});
});
