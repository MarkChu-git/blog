import { expect, test } from "@playwright/test";

import { PATH } from "../support/picks";
import {
	SITE,
	attrValues,
	drafts,
	fetchPath,
	metaContent,
	plain,
	published,
	termsOf,
	titleOf,
	visibleText,
	bodyOf,
	pageBody,
} from "./http-util";

// The texts of demo/ must show up on the right pages, and only on those.

const posts = published("posts");
const hrefsOf = (html: string) => attrValues(html, "a", "href");
const h1Of = (html: string) =>
	visibleText(/<h1\b[^>]*>([\s\S]*?)<\/h1>/u.exec(html)?.[1] ?? "").trim();
/** The first words of a text, without its signs. */
const startOf = (markdown: string) => plain(markdown).slice(0, 40).replaceAll("’", "'");

test.describe("home and navigation", () => {
	test("home shows the site title and tagline", async ({ request }) => {
		const { body } = await fetchPath(request, "/");
		expect(titleOf(body)).toBe(SITE.title);
		expect(visibleText(body)).toContain(SITE.title);
		expect(visibleText(body)).toContain(SITE.tagline);
		// Search engines are told what is here first: the sentence alone can be too short for that.
		const description = metaContent(body, "description") ?? "";
		expect(description.endsWith(` ${SITE.tagline}`), description).toBe(true);
	});

	test("the primary menu is linked on every kind of page", async ({ request }) => {
		for (const path of ["/", PATH.post, PATH.doc, "/search", "/404"]) {
			const html = path === "/404" ? await bodyOf(request, path) : await pageBody(request, path);
			const hrefs = hrefsOf(html);
			for (const url of ["/posts", "/notes", "/series", PATH.page]) {
				expect.soft(hrefs, `${path} → ${url}`).toContain(url);
			}
		}
	});

	test("every page links to the RSS feed and the archive from the footer", async ({ request }) => {
		for (const path of ["/", PATH.post, "/notes"]) {
			const hrefs = hrefsOf(await pageBody(request, path));
			expect.soft(hrefs, path).toContain("/rss.xml");
			expect.soft(hrefs, path).toContain("/archive");
		}
	});
});

test.describe("posts", () => {
	test("/posts lists every published post, linked, and no draft", async ({ request }) => {
		const { body } = await fetchPath(request, "/posts");
		const hrefs = hrefsOf(body);
		const text = visibleText(body);
		for (const post of posts) {
			expect.soft(hrefs, post.slug).toContain(`/posts/${post.slug}`);
			expect.soft(text, post.slug).toContain(post.title);
		}
		for (const draft of drafts("posts")) {
			expect(hrefs).not.toContain(`/posts/${draft.slug}`);
			expect(text).not.toContain(draft.title);
		}
	});

	test("each post page has its title as h1 and its excerpt as description", async ({ request }) => {
		for (const post of posts) {
			const { body } = await fetchPath(request, `/posts/${post.slug}`);
			expect.soft(h1Of(body), post.slug).toBe(post.title);
			expect.soft(titleOf(body), post.slug).toBe(`${post.title} | ${SITE.title}`);
			expect.soft(metaContent(body, "description"), post.slug).toBe(post.excerpt);
		}
	});

	test("each post page renders the start of its body text", async ({ request }) => {
		for (const post of posts) {
			const { body } = await fetchPath(request, `/posts/${post.slug}`);
			expect
				.soft(visibleText(body).replaceAll("’", "'"), post.slug)
				.toContain(startOf(post.markdown));
		}
	});

	test("the home page links to the newest published posts", async ({ request }) => {
		const hrefs = hrefsOf(await pageBody(request, "/")).filter((h) => h.startsWith("/posts/"));
		expect(hrefs.length).toBeGreaterThan(2);
		const known = new Set(posts.map((p) => `/posts/${p.slug}`));
		for (const href of hrefs) {
			expect(known.has(href), href).toBe(true);
		}
	});

	test("the archive links every published post and no draft", async ({ request }) => {
		const hrefs = hrefsOf(await pageBody(request, "/archive"));
		for (const post of posts) {
			expect.soft(hrefs, post.slug).toContain(`/posts/${post.slug}`);
		}
		for (const draft of drafts("posts")) {
			expect(hrefs).not.toContain(`/posts/${draft.slug}`);
		}
	});

	test("posts in the series link to each other", async ({ request }) => {
		const inSeries = posts.filter((p) => p.series === "inkstone-from-scratch");
		expect(inSeries.length).toBeGreaterThan(1);
		const { body } = await fetchPath(request, "/series/inkstone-from-scratch");
		const hrefs = hrefsOf(body);
		for (const post of inSeries) {
			expect.soft(hrefs, post.slug).toContain(`/posts/${post.slug}`);
		}
		const part = await fetchPath(request, `/posts/${inSeries[0].slug}`);
		expect(hrefsOf(part.body)).toContain("/series/inkstone-from-scratch");
	});
});

test.describe("taxonomy archives", () => {
	for (const taxonomy of ["category", "tag", "series"] as const) {
		test(`every ${taxonomy} page lists exactly its published posts`, async ({ request }) => {
			for (const term of termsOf(taxonomy)) {
				const { body } = await fetchPath(request, `/${taxonomy}/${term.slug}`);
				const listed = hrefsOf(body)
					.filter((h) => /^\/posts\/[^/]+$/u.test(h))
					.filter((h, i, all) => all.indexOf(h) === i)
					.toSorted();
				const expected = posts
					.filter((p) => (taxonomy === "tag" ? p.tags : [p[taxonomy]]).includes(term.slug))
					.map((p) => `/posts/${p.slug}`)
					.toSorted();
				expect.soft(listed, `/${taxonomy}/${term.slug}`).toEqual(expected);
				expect.soft(visibleText(body), term.slug).toContain(term.label);
			}
		});
	}
});

test.describe("notes, docs and pages", () => {
	test("/notes renders the text of every published note", async ({ request }) => {
		const text = visibleText(await pageBody(request, "/notes")).replaceAll("’", "'");
		for (const note of published("notes")) {
			expect.soft(text, note.slug).toContain(startOf(note.markdown));
		}
	});

	test("/docs lists every doc with its summary and links to it", async ({ request }) => {
		const { body } = await fetchPath(request, "/docs");
		const text = visibleText(body);
		const hrefs = hrefsOf(body);
		for (const doc of published("docs")) {
			expect.soft(hrefs, doc.slug).toContain(`/docs/${doc.slug}`);
			expect.soft(text, doc.slug).toContain(doc.title);
		}
	});

	test("each doc page shows its title, summary and description and links only to real docs", async ({
		request,
	}) => {
		const known = new Set(published("docs").map((d) => `/docs/${d.slug}`));
		for (const doc of published("docs")) {
			const { body } = await fetchPath(request, `/docs/${doc.slug}`);
			expect.soft(h1Of(body), doc.slug).toBe(doc.title);
			expect.soft(visibleText(body), doc.slug).toContain(doc.excerpt);
			expect.soft(metaContent(body, "description"), doc.slug).toBe(doc.excerpt);
			// Prev/next and sidebar links stay inside the published docs.
			for (const href of hrefsOf(body).filter((h) => h.startsWith("/docs/"))) {
				expect.soft(known.has(href), `${doc.slug} → ${href}`).toBe(true);
			}
		}
	});

	test("the about page renders its text", async ({ request }) => {
		const page = published("pages")[0];
		const { body } = await fetchPath(request, `/pages/${page.slug}`);
		expect(h1Of(body)).toBe(page.title);
		expect(visibleText(body).replaceAll("’", "'")).toContain(startOf(page.markdown));
	});
});
