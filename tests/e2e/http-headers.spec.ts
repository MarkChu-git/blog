import { expect, test } from "@playwright/test";

import { PAGE_ROUTES, fetchPath } from "./http-util";

// Response headers. What the site configures is asserted exactly; what it does not configure is
// recorded as an annotation (visible in the Playwright report) instead of being asserted away.

test.describe("security headers on every public page", () => {
	test("nosniff and framing protection are on every page", async ({ request }) => {
		for (const path of PAGE_ROUTES) {
			const { headers } = await fetchPath(request, path);
			expect.soft(headers["x-content-type-options"], path).toBe("nosniff");
			expect.soft(headers["x-frame-options"], path).toMatch(/^(?:SAMEORIGIN|DENY)$/u);
		}
	});

	test("referrer-policy and permissions-policy are set on every page", async ({ request }) => {
		for (const path of PAGE_ROUTES) {
			const { headers } = await fetchPath(request, path);
			expect.soft(headers["referrer-policy"], path).toBe("strict-origin-when-cross-origin");
			const policy = headers["permissions-policy"] ?? "";
			for (const feature of ["camera", "microphone", "geolocation", "payment"]) {
				expect.soft(policy, `${path} ${feature}`).toContain(`${feature}=()`);
			}
		}
	});

	test("no page discloses its stack through server or x-powered-by", async ({ request }) => {
		for (const path of PAGE_ROUTES) {
			const { headers } = await fetchPath(request, path);
			expect.soft(headers["x-powered-by"], path).toBeUndefined();
			expect.soft(headers.server ?? "", path).not.toMatch(/\d+\.\d+/u);
		}
	});

	test("a content security policy blocks plugins, <base>, foreign form posts and framing by others", async ({
		request,
	}) => {
		for (const path of PAGE_ROUTES) {
			const { headers } = await fetchPath(request, path);
			const policy = headers["content-security-policy"] ?? "";
			for (const directive of [
				"base-uri 'self'",
				"object-src 'none'",
				"form-action 'self'",
				"frame-ancestors 'self'",
			]) {
				expect.soft(policy, `${path} ${directive}`).toContain(directive);
			}
			expect.soft(policy, path).not.toContain("unsafe-eval");
			expect.soft(headers["cross-origin-opener-policy"], path).toBeUndefined();
		}
	});

	test("gaps: script-src and HSTS are not asserted on the preview", async ({ request }) => {
		const { headers } = await fetchPath(request, "/");
		// script-src needs a hash per inline script (theme, speculation rules, islands): not set yet.
		if (!/script-src/u.test(headers["content-security-policy"] ?? "")) {
			test.info().annotations.push({
				type: "finding",
				description: "public pages do not restrict script-src",
			});
		}
		// HSTS is only sent over https, which the local preview is not.
		expect(headers["strict-transport-security"]).toBeUndefined();
		expect(Object.keys(headers).filter((h) => h.startsWith("access-control-allow-origin"))).toEqual(
			[],
		);
	});

	test("server-timing exposes only timing counters", async ({ request }) => {
		const { headers } = await fetchPath(request, "/");
		const timing = headers["server-timing"];
		if (timing === undefined) {
			return;
		}
		test.info().annotations.push({
			type: "finding",
			description: `public pages send server-timing (${timing.split(",").length} metrics incl. DB query counts)`,
		});
		for (const metric of timing.split(",")) {
			expect(metric.trim()).toMatch(/^[a-z.]+;dur=\d+(?:\.\d+)?(?:;desc="[^"]*")?$/u);
		}
	});
});

test.describe("content type and caching", () => {
	test("HTML pages are text/html and declare UTF-8 inside the first 1024 bytes", async ({
		request,
	}) => {
		for (const path of PAGE_ROUTES) {
			const { headers, body } = await fetchPath(request, path);
			expect.soft(headers["content-type"], path).toMatch(/^text\/html/u);
			expect.soft(body.slice(0, 1024), path).toMatch(/<meta charset="utf-8"/iu);
			if (!/charset=utf-8/iu.test(headers["content-type"] ?? "")) {
				test.info().annotations.push({
					type: "finding",
					description: `${path}: content-type has no charset parameter (the <meta charset> covers it)`,
				});
				break;
			}
		}
	});

	test("pages are never marked immutable or publicly cached for more than an hour", async ({
		request,
	}) => {
		for (const path of PAGE_ROUTES) {
			const { headers } = await fetchPath(request, path);
			const cc = headers["cache-control"] ?? "";
			expect.soft(cc, path).not.toContain("immutable");
			const maxAge = /max-age=(\d+)/u.exec(cc)?.[1];
			if (maxAge !== undefined) {
				expect.soft(Number(maxAge), path).toBeLessThanOrEqual(3600);
			}
		}
		const { headers } = await fetchPath(request, "/");
		if (headers["cache-control"] === undefined) {
			test.info().annotations.push({
				type: "finding",
				description: "HTML pages send no cache-control header (CDN/browser heuristics apply)",
			});
		}
	});

	test("the hashed stylesheet is immutable for a year", async ({ request }) => {
		const { body } = await fetchPath(request, "/");
		const css = /href="(\/_astro\/[^"]+\.css)"/u.exec(body)?.[1] ?? "";
		const res = await request.get(css);
		expect(res.status()).toBe(200);
		expect(res.headers()["cache-control"]).toBe("public, max-age=31536000, immutable");
		expect(res.headers()["content-type"]).toMatch(/^text\/css/u);
	});

	test("an unknown /_astro asset is a 404, not an immutable HTML page", async ({ request }) => {
		const res = await request.get("/_astro/does-not-exist.abc123.js");
		expect(res.status()).toBe(404);
		expect(res.headers()["cache-control"] ?? "").not.toContain("immutable");
		expect(res.headers()["content-type"]).not.toMatch(/javascript/u);
	});

	test("robots.txt, sitemap and RSS carry short public caches and explicit charsets", async ({
		request,
	}) => {
		const robots = await request.get("/robots.txt");
		expect(robots.headers()["content-type"]).toBe("text/plain; charset=utf-8");
		expect(robots.headers()["cache-control"]).toBe("public, max-age=86400");
		const rss = await request.get("/rss.xml");
		expect(rss.headers()["content-type"]).toBe("application/rss+xml; charset=utf-8");
		expect(rss.headers()["cache-control"]).toBe("public, max-age=3600");
		const sitemap = await request.get("/sitemap.xml");
		expect(sitemap.headers()["content-type"]).toBe("application/xml; charset=utf-8");
	});

	test("admin and API responses are private, uncacheable and the admin ships a strict CSP", async ({
		request,
	}) => {
		for (const path of [
			"/_emdash/admin/login",
			"/_emdash/api/search?q=static",
			"/_emdash/api/schema",
		]) {
			const res = await request.get(path, { maxRedirects: 0 });
			expect.soft(res.headers()["cache-control"], path).toBe("private, no-store");
		}
		const res = await request.get("/_emdash/admin/login", { maxRedirects: 0 });
		expect(res.status()).toBe(200);
		expect(res.headers()["x-frame-options"]).toBe("DENY");
		const csp = res.headers()["content-security-policy"] ?? "";
		for (const directive of [
			"default-src 'self'",
			"object-src 'none'",
			"base-uri 'self'",
			"frame-ancestors 'none'",
		]) {
			expect(csp).toContain(directive);
		}
		expect(csp).not.toContain("unsafe-eval");
	});

	test("a cross-origin request gets no CORS allow-origin from pages or the API", async ({
		request,
	}) => {
		for (const path of ["/", "/posts", "/rss.xml", "/_emdash/api/search?q=static"]) {
			const res = await request.get(path, {
				headers: { Origin: "https://evil.example" },
				maxRedirects: 0,
			});
			expect.soft(res.headers()["access-control-allow-origin"], path).toBeUndefined();
		}
	});
});
