import { expect, test } from "@playwright/test";

import { PATH, SLUG, TITLE } from "../support/picks";
import {
	drafts,
	fetchPath,
	metaContent,
	titleOf,
	visibleText,
	bodyOf,
	finalStatusOf,
	headersOf,
	statusOf,
} from "./http-util";

// 404 behaviour, malformed URLs, URL variants and unsupported methods.

const NOT_FOUND_TITLE = /Page not found/u;

for (const [collection, route] of [
	["posts", "/posts/no-such-post"],
	["docs", "/docs/no-such-doc"],
	["pages", "/pages/no-such-page"],
	["categories", "/category/no-such-category"],
	["tags", "/tag/no-such-tag"],
	["series", "/series/no-such-series"],
] as const) {
	test(`unknown ${collection} slug leads to a 404 page, never a 200`, async ({ request }) => {
		const res = await request.get(route, { maxRedirects: 0 });
		expect(res.status()).toBe(404);
		expect(titleOf(await res.text())).toMatch(NOT_FOUND_TITLE);
	});
}

test("a draft post is as invisible as a missing one", async ({ request }) => {
	for (const draft of drafts("posts")) {
		const res = await request.get(`/posts/${draft.slug}`);
		expect(res.status(), draft.slug).toBe(404);
	}
});

test("the 404 page is HTML, titled, and carries the site chrome", async ({ request }) => {
	const res = await request.get("/404", { maxRedirects: 0 });
	expect(res.status()).toBe(404);
	expect(res.headers()["content-type"]).toMatch(/^text\/html/u);
	const html = await res.text();
	expect(titleOf(html)).toMatch(NOT_FOUND_TITLE);
	expect(html).toContain('href="/posts"');
	expect(html.match(/<h1\b/gu)).toHaveLength(1);
});

test("the 404 page does not ask to be indexed under a canonical URL", async ({ request }) => {
	const html = await bodyOf(request, "/404");
	const robots = metaContent(html, "robots");
	const hasCanonical = /rel="canonical"/u.test(html);
	expect(robots !== undefined && /noindex/u.test(robots) ? true : !hasCanonical).toBe(true);
});

const FILE_LEAK = /root:.*:0:0|"dependencies"|import \{|<<<<<<<|\[fonts\]/u;

test("probes for admin, secret and source files are 404s that leak nothing", async ({
	request,
}) => {
	for (const path of [
		"/nope",
		"/admin",
		"/wp-login.php",
		"/_emdash/admin",
		"/_emdash/api/content/posts",
		"/.env",
		"/.git/config",
		"/package.json",
		"/src/pages/index.astro",
		"/astro.config.ts",
		"/node_modules/.package-lock.json",
	]) {
		const res = await request.get(path, { maxRedirects: 0 });
		expect.soft(res.status(), path).toBe(404);
		expect.soft(await res.text(), path).not.toMatch(FILE_LEAK);
	}
});

test("case, extension and alias variants of real URLs are 404, not duplicates", async ({
	request,
}) => {
	for (const path of [
		"/index.html",
		"/POSTS",
		`/Posts/${SLUG.post}`,
		"/RSS.xml",
		"/rss",
		"/feed.xml",
		"/sitemap-index.xml",
	]) {
		const res = await request.get(path, { maxRedirects: 0 });
		expect.soft(res.status(), path).toBe(404);
		expect.soft(res.headers()["content-type"], path).toMatch(/^(?:text\/html|application\/xml)/u);
	}
});

const TRAVERSAL_BODY = /root:.*:0:0|\[fonts\]|"name":\s*"blog"/u;

test("encoded path traversal in a slug never reaches the filesystem", async ({ request }) => {
	for (const path of [
		"/posts/..%2f..%2f..%2fetc%2fpasswd",
		"/posts/%2e%2e%2f%2e%2e%2fetc%2fpasswd",
		"/posts/%252e%252e%252fetc%252fpasswd",
		"/posts/..%5c..%5cwindows%5cwin.ini",
		"/posts/%c0%ae%c0%ae/%c0%ae%c0%ae/etc/passwd",
		"/docs/..%2f..%2fpackage.json",
	]) {
		const res = await request.get(path, { maxRedirects: 0 });
		expect.soft(res.status(), path).not.toBe(200);
		expect.soft(res.status(), path).toBeLessThan(500);
		expect.soft(await res.text(), path).not.toMatch(TRAVERSAL_BODY);
	}
});

test("traversal out of /_astro, /api and via a null byte is refused", async ({ request }) => {
	for (const path of [
		"/_astro/..%2f..%2fpackage.json",
		"/_astro/%2e%2e/%2e%2e/package.json",
		"/api/..%2f..%2fetc%2fpasswd",
		`${PATH.post}%00.html`,
	]) {
		const res = await request.get(path, { maxRedirects: 0 });
		expect.soft(res.status(), path).not.toBe(200);
		expect.soft(res.status(), path).toBeLessThan(500);
		expect.soft(await res.text(), path).not.toMatch(TRAVERSAL_BODY);
	}
});

test("a malformed percent escape is a 400 or 404 without a stack trace", async ({ request }) => {
	for (const path of ["/posts/%ZZ", "/posts/%", "/search?q=%E0%A4%A", "/category/%FF"]) {
		const res = await request.get(path, { maxRedirects: 0 });
		expect.soft(res.status(), path).toBeLessThan(500);
		const body = await res.text();
		expect.soft(body, path).not.toMatch(/\bat \S+ \(|node_modules|workerd|stack/iu);
	}
});

test.describe("URL variants of an existing post", () => {
	const post = PATH.post;

	test("a trailing slash serves the same page with a slash-free canonical", async ({ request }) => {
		const plain = await fetchPath(request, post);
		const slash = await request.get(`${post}/`, { maxRedirects: 0 });
		expect(slash.status()).toBe(200);
		const canonical = /rel="canonical" href="([^"]+)"/u.exec(await slash.text())?.[1] ?? "";
		expect(new URL(canonical).pathname).toBe(post);
		expect(/rel="canonical" href="([^"]+)"/u.exec(plain.body)?.[1]).toBe(canonical);
	});

	test("query strings do not change the page or its canonical", async ({ request }) => {
		const res = await request.get(`${post}?utm_source=test&ref=x#frag`, { maxRedirects: 0 });
		expect(res.status()).toBe(200);
		const canonical = /rel="canonical" href="([^"]+)"/u.exec(await res.text())?.[1] ?? "";
		expect(new URL(canonical).search).toBe("");
	});

	test("percent-encoded hyphens resolve to the same entry", async ({ request }) => {
		const res = await request.get("/posts/the%2Dcase%2Dfor%2Dstatic", { maxRedirects: 0 });
		expect(res.status()).toBe(200);
		expect(titleOf(await res.text())).toContain(TITLE.post);
	});

	test("slugs are case-sensitive: upper-case is not found", async ({ request }) => {
		const res = await request.get("/posts/THE-CASE-FOR-STATIC");
		expect(res.status()).toBe(404);
	});

	test("an encoded space or slash inside the slug is not found", async ({ request }) => {
		for (const path of [PATH.post.replaceAll("-", "%20"), `${PATH.post}%2Fextra`]) {
			expect.soft(await finalStatusOf(request, path), path).toBe(404);
		}
	});

	test("an extra path segment after a post is not found", async ({ request }) => {
		expect(await finalStatusOf(request, `${post}/extra`)).toBe(404);
	});
});

test("top-level list pages accept a trailing slash", async ({ request }) => {
	for (const path of ["/posts/", "/notes/", "/series/", "/docs/", "/archive/", "/search/"]) {
		const res = await request.get(path, { maxRedirects: 0 });
		expect.soft(res.status(), path).toBe(200);
	}
});

test("error pages do not leak the request into their markup unescaped", async ({ request }) => {
	const res = await request.get(`/posts/${encodeURIComponent("<script>alert(1)</script>")}`);
	expect(res.status()).toBe(404);
	const html = await res.text();
	expect(html).not.toContain("<script>alert(1)");
	expect(visibleText(html)).not.toContain("alert(1)");
});

test.describe("unsupported methods", () => {
	test("pages reject POST, PUT, PATCH and DELETE with 405 and an Allow header", async ({
		request,
	}) => {
		for (const path of ["/", "/posts", PATH.post, "/search", PATH.doc]) {
			const before = await bodyOf(request, path);
			for (const method of ["POST", "PUT", "PATCH", "DELETE"] as const) {
				const res = await request.fetch(path, { method, data: { title: "x" }, maxRedirects: 0 });
				expect.soft(res.status(), `${method} ${path}`).toBe(405);
				expect.soft(res.headers().allow, `${method} ${path}`).toBe("GET, HEAD, OPTIONS");
				expect.soft(res.headers()["set-cookie"], `${method} ${path}`).toBeUndefined();
			}
			expect.soft(await bodyOf(request, path), `${path} afterwards`).toBe(before);
		}
	});

	test("OPTIONS on a page answers without exposing an allow-origin", async ({ request }) => {
		const res = await request.fetch("/posts", {
			method: "OPTIONS",
			headers: { Origin: "https://evil.example", "Access-Control-Request-Method": "POST" },
		});
		expect(res.status()).toBeLessThan(500);
		expect(res.headers()["access-control-allow-origin"]).toBeUndefined();
	});

	test("the feed and sitemap endpoints only answer reads", async ({ request }) => {
		for (const path of ["/rss.xml", "/sitemap.xml", "/robots.txt"]) {
			for (const method of ["POST", "PUT", "DELETE"] as const) {
				const res = await request.fetch(path, { method, data: {} });
				expect.soft(res.status(), `${method} ${path}`).toBeGreaterThanOrEqual(400);
				expect.soft(res.status(), `${method} ${path}`).toBeLessThan(500);
			}
		}
	});

	test("only Inkstone may say that something was published", async ({ request }) => {
		const data = { event: "publish", post: { id: "1", slug: "a", url: null } };
		for (const headers of [
			undefined,
			{ "X-Inkstone-Signature": "sha256=" },
			{ "X-Inkstone-Signature": `sha256=${"0".repeat(64)}` },
		]) {
			const res = await request.post("/api/inkstone", { data, headers });
			expect(res.status()).toBe(401);
		}
		expect(await statusOf(request, "/api/inkstone")).toBe(404);
	});

	test("a service that watches the site hears that all is well, however it asks", async ({
		request,
	}) => {
		const res = await request.get("/api/health");
		expect(res.status()).toBe(200);
		expect(await res.json()).toMatchObject({ status: "ok" });
		expect(res.headers()["cache-control"]).toBe("no-store");
		const head = await request.head("/api/health");
		expect(head.status()).toBe(200);
	});
});

test("a note has an address of its own, which leads to its place on the page", async ({
	request,
}) => {
	const res = await request.get(PATH.note, { maxRedirects: 0 });
	expect(res.status()).toBe(302);
	expect(headersOf(res).location).toBe(`/notes#${SLUG.note}`);
	expect(await statusOf(request, "/notes/no-such-note")).toBe(404);
});

test("a post that is in no list is there for who has its address, and not for search engines", async ({
	request,
}) => {
	const { status, body } = await fetchPath(request, PATH.blocks);
	expect(status).toBe(200);
	expect(metaContent(body, "robots")).toBe("noindex");
	for (const list of ["/", "/posts", "/archive", "/sitemap.xml", "/rss.xml", "/tag/tools"]) {
		expect.soft(await bodyOf(request, list), list).not.toContain(SLUG.blocks);
	}
});

test("a draft needs a key, and an old or invented one opens nothing", async ({ request }) => {
	for (const path of ["/draft/blog/nothing", "/zh/draft/notes/nothing", "/draft/nowhere/nothing"]) {
		expect.soft(await statusOf(request, path), path).toBe(404);
	}
});

test("the addresses Inkstone writes for English lead to those without a prefix", async ({
	request,
}) => {
	const res = await request.get(`/en${PATH.post}`, { maxRedirects: 0 });
	expect(res.status()).toBe(301);
	expect(headersOf(res).location).toBe(PATH.post);
});
