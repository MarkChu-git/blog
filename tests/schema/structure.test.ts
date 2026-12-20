import { describe, expect, it } from "vite-plus/test";

import { ROUTES } from "../e2e/routes";
import { seed } from "./support/seed";
import { pageRoutes } from "./support/site";

/**
 * Snapshots of the site's structure. They exist so that a change to the schema, the taxonomies, the
 * menus or the URL space shows up as a reviewable diff instead of slipping through. Update them
 * deliberately with `vp test run -u`.
 */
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
		const summary = (seed.taxonomies ?? []).map((t) => ({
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
				items: m.items.map((i) => `${i.label} → ${i.url}`),
			})),
		).toMatchInlineSnapshot(`
			[
			  {
			    "items": [
			      "Writing → /posts",
			      "Notes → /notes",
			      "Projects → /projects",
			      "About → /pages/about",
			    ],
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
					published: entries.filter((e) => (e.status ?? "published") === "published").length,
					draft: entries.filter((e) => e.status === "draft").length,
				},
			]),
		);
		expect(counts).toMatchInlineSnapshot(`
			{
			  "docs": {
			    "draft": 0,
			    "published": 3,
			  },
			  "notes": {
			    "draft": 0,
			    "published": 3,
			  },
			  "pages": {
			    "draft": 0,
			    "published": 1,
			  },
			  "posts": {
			    "draft": 1,
			    "published": 10,
			  },
			  "projects": {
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
			  "/lab",
			  "/notes",
			  "/pages/[slug]",
			  "/posts/[slug]",
			  "/posts",
			  "/projects/[slug]",
			  "/projects",
			  "/rss.xml",
			  "/search",
			  "/series/[slug]",
			  "/tag/[slug]",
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
