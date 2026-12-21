import { expect, test } from "@playwright/test";

import {
	drafts,
	fetchPath,
	metaContent,
	titleOf,
	visibleText,
	bodyOf,
	finalStatusOf,
	headersOf,
} from "./http-util";

// 404 behaviour, malformed URLs, URL variants and unsupported methods.

const NOT_FOUND_TITLE = /Page not found/u;

// Detail routes do not 404 directly: they redirect to /404, which answers 404.
for (const [collection, route] of [
	["posts", "/posts/no-such-post"],
	["projects", "/projects/no-such-project"],
	["docs", "/docs/no-such-doc"],
	["pages", "/pages/no-such-page"],
	["categories", "/category/no-such-category"],
	["tags", "/tag/no-such-tag"],
	["series", "/series/no-such-series"],
] as const) {
	test(`unknown ${collection} slug leads to a 404 page, never a 200`, async ({ request }) => {
		const first = await request.get(route, { maxRedirects: 0 });
		expect([302, 404]).toContain(first.status());
		if (first.status() === 302) {
			expect(new URL(headersOf(first).location ?? "", "http://x").pathname).toBe("/404");
		}
		const final = await request.get(route);
		expect(final.status()).toBe(404);
		expect(titleOf(await final.text())).toMatch(NOT_FOUND_TITLE);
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
		"/notes/note-ship-small",
		"/index.html",
		"/POSTS",
		"/Posts/the-case-for-static",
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

const TRAVERSAL_BODY = /root:.*:0:0|\[fonts\]|"name":\s*"@emdash-cms/u;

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

test("traversal out of /_astro, /_emdash and via a null byte is refused", async ({ request }) => {
	for (const path of [
		"/_astro/..%2f..%2fpackage.json",
		"/_astro/%2e%2e/%2e%2e/package.json",
		"/_emdash/api/..%2f..%2fetc%2fpasswd",
		"/posts/the-case-for-static%00.html",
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
	const post = "/posts/the-case-for-static";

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
		expect(titleOf(await res.text())).toContain("The Case for Static");
	});

	test("slugs are case-sensitive: upper-case is not found", async ({ request }) => {
		const res = await request.get("/posts/THE-CASE-FOR-STATIC");
		expect(res.status()).toBe(404);
	});

	test("an encoded space or slash inside the slug is not found", async ({ request }) => {
		for (const path of ["/posts/the%20case-for-static", "/posts/the-case-for-static%2Fextra"]) {
			expect.soft(await finalStatusOf(request, path), path).toBe(404);
		}
	});

	test("an extra path segment after a post is not found", async ({ request }) => {
		expect(await finalStatusOf(request, `${post}/extra`)).toBe(404);
	});
});

test("top-level list pages accept a trailing slash", async ({ request }) => {
	for (const path of ["/posts/", "/notes/", "/projects/", "/docs/", "/archive/", "/search/"]) {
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
		for (const path of [
			"/",
			"/posts",
			"/posts/the-case-for-static",
			"/search",
			"/docs/installation",
		]) {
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

	test("the API still accepts its own writes' methods (rejected only for auth)", async ({
		request,
	}) => {
		const res = await request.fetch("/_emdash/api/content/posts", { method: "POST", data: {} });
		expect(res.status()).not.toBe(405);
		expect([400, 401, 403]).toContain(res.status());
	});
});
