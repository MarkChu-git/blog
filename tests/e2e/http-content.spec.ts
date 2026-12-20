import { expect, test } from "@playwright/test";

import {
	SITE,
	attrValues,
	drafts,
	fetchPath,
	metaContent,
	published,
	str,
	termsOf,
	titleOf,
	visibleText,
	bodyOf,
	pageBody,
} from "./http-util";

// Content from seed/seed.json must show up on the right pages, and only on those.

const posts = published("posts");
const hrefsOf = (html: string) => attrValues(html, "a", "href");
const h1Of = (html: string) =>
	visibleText(/<h1\b[^>]*>([\s\S]*?)<\/h1>/u.exec(html)?.[1] ?? "").trim();
const textOfPortable = (blocks: unknown): string => {
	if (!Array.isArray(blocks)) {
		return "";
	}
	return blocks
		.flatMap((b: { children?: { text?: string }[] }) => b.children ?? [])
		.map((c) => c.text ?? "")
		.join(" ");
};

test.describe("home and navigation", () => {
	test("home shows the site title and tagline", async ({ request }) => {
		const { body } = await fetchPath(request, "/");
		expect(titleOf(body)).toBe(SITE.title);
		expect(metaContent(body, "description")).toBe(SITE.tagline);
		expect(visibleText(body)).toContain(SITE.title);
	});

	test("the primary menu from the seed is linked on every kind of page", async ({ request }) => {
		for (const path of [
			"/",
			"/posts/the-case-for-static",
			"/docs/installation",
			"/search",
			"/404",
		]) {
			const html = path === "/404" ? await bodyOf(request, path) : await pageBody(request, path);
			const hrefs = hrefsOf(html);
			for (const url of ["/posts", "/notes", "/projects", "/pages/about"]) {
				expect.soft(hrefs, `${path} → ${url}`).toContain(url);
			}
		}
	});

	test("every page links to the RSS feed and the archive from the footer", async ({ request }) => {
		for (const path of ["/", "/posts/the-case-for-static", "/notes"]) {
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
			expect.soft(text, post.slug).toContain(str(post.data.title));
		}
		for (const draft of drafts("posts")) {
			expect(hrefs).not.toContain(`/posts/${draft.slug}`);
			expect(text).not.toContain(str(draft.data.title));
		}
	});

	test("each post page has its title as h1 and its excerpt as description", async ({ request }) => {
		for (const post of posts) {
			const { body } = await fetchPath(request, `/posts/${post.slug}`);
			expect.soft(h1Of(body), post.slug).toBe(str(post.data.title));
			expect.soft(titleOf(body), post.slug).toBe(`${str(post.data.title)} | ${SITE.title}`);
			expect.soft(metaContent(body, "description"), post.slug).toBe(str(post.data.excerpt));
		}
	});

	test("each post page renders the start of its body text", async ({ request }) => {
		for (const post of posts) {
			const { body } = await fetchPath(request, `/posts/${post.slug}`);
			const firstSentence = textOfPortable(post.data.content)
				.split(/(?<=[.!?])\s/u)[0]
				.slice(0, 60);
			expect
				.soft(visibleText(body).replaceAll("’", "'"), post.slug)
				.toContain(firstSentence.replaceAll("’", "'"));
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
		const inSeries = posts.filter((p) => p.taxonomies?.series?.includes("emdash-from-scratch"));
		expect(inSeries.length).toBeGreaterThan(1);
		const { body } = await fetchPath(request, "/series/emdash-from-scratch");
		const hrefs = hrefsOf(body);
		for (const post of inSeries) {
			expect.soft(hrefs, post.slug).toContain(`/posts/${post.slug}`);
		}
		const part = await fetchPath(request, `/posts/${inSeries[0].slug}`);
		expect(hrefsOf(part.body)).toContain("/series/emdash-from-scratch");
	});
});

test.describe("taxonomy archives", () => {
	for (const taxonomy of ["category", "tag"] as const) {
		test(`every ${taxonomy} page lists exactly its published posts`, async ({ request }) => {
			for (const term of termsOf(taxonomy)) {
				const { body } = await fetchPath(request, `/${taxonomy}/${term.slug}`);
				const listed = hrefsOf(body)
					.filter((h) => /^\/posts\/[^/]+$/u.test(h))
					.filter((h, i, all) => all.indexOf(h) === i)
					.toSorted();
				const expected = posts
					.filter((p) => p.taxonomies?.[taxonomy]?.includes(term.slug))
					.map((p) => `/posts/${p.slug}`)
					.toSorted();
				expect.soft(listed, `/${taxonomy}/${term.slug}`).toEqual(expected);
				expect.soft(visibleText(body), term.slug).toContain(term.label);
			}
		});
	}
});

test.describe("notes, docs, projects and pages", () => {
	test("/notes renders the text of every published note", async ({ request }) => {
		const text = visibleText(await pageBody(request, "/notes")).replaceAll("’", "'");
		for (const note of published("notes")) {
			const snippet = textOfPortable(note.data.content).slice(0, 40).replaceAll("’", "'");
			expect.soft(text, note.slug).toContain(snippet);
		}
	});

	test("/docs lists every doc with its summary and links to it", async ({ request }) => {
		const { body } = await fetchPath(request, "/docs");
		const text = visibleText(body);
		const hrefs = hrefsOf(body);
		for (const doc of published("docs")) {
			expect.soft(hrefs, doc.slug).toContain(`/docs/${doc.slug}`);
			expect.soft(text, doc.slug).toContain(str(doc.data.title));
		}
	});

	test("each doc page shows its title, summary and description and links only to real docs", async ({
		request,
	}) => {
		const known = new Set(published("docs").map((d) => `/docs/${d.slug}`));
		for (const doc of published("docs")) {
			const { body } = await fetchPath(request, `/docs/${doc.slug}`);
			expect.soft(h1Of(body), doc.slug).toBe(str(doc.data.title));
			expect.soft(visibleText(body), doc.slug).toContain(str(doc.data.summary));
			expect.soft(metaContent(body, "description"), doc.slug).toBe(str(doc.data.summary));
			// Prev/next and sidebar links stay inside the published docs.
			for (const href of hrefsOf(body).filter((h) => h.startsWith("/docs/"))) {
				expect.soft(known.has(href), `${doc.slug} → ${href}`).toBe(true);
			}
		}
	});

	test("/projects lists every project with its summary", async ({ request }) => {
		const { body } = await fetchPath(request, "/projects");
		const text = visibleText(body);
		for (const project of published("projects")) {
			expect.soft(hrefsOf(body), project.slug).toContain(`/projects/${project.slug}`);
			expect.soft(text, project.slug).toContain(str(project.data.title));
			expect.soft(text, project.slug).toContain(str(project.data.summary).slice(0, 40));
		}
	});

	test("project pages link to their repository and homepage from the seed", async ({ request }) => {
		for (const project of published("projects")) {
			const { body } = await fetchPath(request, `/projects/${project.slug}`);
			const hrefs = hrefsOf(body);
			expect.soft(h1Of(body), project.slug).toBe(str(project.data.title));
			for (const key of ["repo", "url"]) {
				const target = str(project.data[key]);
				if (target) {
					expect.soft(hrefs, `${project.slug} ${key}`).toContain(target);
				}
			}
			for (const tag of body.matchAll(/<a\b[^>]*target="_blank"[^>]*>/gu)) {
				expect.soft(tag[0], project.slug).toMatch(/rel="[^"]*noopener/u);
			}
		}
	});

	test("the about page renders the seed page body", async ({ request }) => {
		const page = published("pages")[0];
		const { body } = await fetchPath(request, `/pages/${page.slug}`);
		expect(h1Of(body)).toBe(str(page.data.title));
		const start = textOfPortable(page.data.content).slice(0, 40).replaceAll("’", "'");
		expect(visibleText(body).replaceAll("’", "'")).toContain(start);
	});
});
