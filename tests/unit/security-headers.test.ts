import { describe, expect, it } from "vite-plus/test";

import {
	HSTS,
	SECURITY_HEADERS,
	isEmDashPath,
	withSecurityHeaders,
} from "../../src/utils/security-headers";

const page = (path = "/posts", base = "https://site.test") => new Request(`${base}${path}`);
const html = () => new Response("<p>hi</p>", { headers: { "Content-Type": "text/html" } });

describe("isEmDashPath", () => {
	it.each(["/_emdash", "/_emdash/", "/_emdash/admin", "/_emdash/api/content"])(
		"%s belongs to EmDash",
		(path) => {
			expect(isEmDashPath(path)).toBe(true);
		},
	);

	it.each([
		"/",
		"/posts",
		"/posts/_emdash-notes",
		"/_emdashes",
		"/search",
		"/x/y/_emdash/z",
		"/posts/_emdash",
		"/blog/_emdash/admin",
	])("%s is a public page", (path) => {
		expect(isEmDashPath(path)).toBe(false);
	});
});

describe("withSecurityHeaders", () => {
	it("adds the CSP to a public page", () => {
		const out = withSecurityHeaders(page(), html());
		expect(out.headers.get("Content-Security-Policy")).toBe(
			SECURITY_HEADERS["Content-Security-Policy"],
		);
		expect(out.headers.has("Cross-Origin-Opener-Policy")).toBe(false);
	});

	it("keeps the body, status and the headers the response already had", async () => {
		const original = new Response("<p>hi</p>", {
			status: 404,
			headers: { "Content-Type": "text/html", "X-Frame-Options": "SAMEORIGIN" },
		});
		const out = withSecurityHeaders(page("/missing"), original);
		expect(out.status).toBe(404);
		expect(out.headers.get("Content-Type")).toBe("text/html");
		expect(out.headers.get("X-Frame-Options")).toBe("SAMEORIGIN");
		await expect(out.text()).resolves.toBe("<p>hi</p>");
	});

	it("sends HSTS over https only", () => {
		expect(withSecurityHeaders(page(), html()).headers.get("Strict-Transport-Security")).toBe(HSTS);
		expect(
			withSecurityHeaders(page("/", "http://localhost:4321"), html()).headers.has(
				"Strict-Transport-Security",
			),
		).toBe(false);
	});

	it("never replaces a policy the route set itself", () => {
		const own = new Response("x", {
			headers: {
				"Content-Security-Policy": "default-src 'none'",
				"Strict-Transport-Security": "max-age=1",
			},
		});
		const out = withSecurityHeaders(page(), own);
		expect(out.headers.get("Content-Security-Policy")).toBe("default-src 'none'");
		expect(out.headers.get("Strict-Transport-Security")).toBe("max-age=1");
	});

	it("leaves EmDash's admin and API responses exactly as they are", () => {
		for (const path of ["/_emdash/admin", "/_emdash/api/content/posts"]) {
			const response = html();
			expect(withSecurityHeaders(page(path), response)).toBe(response);
		}
	});

	it("returns an upgrade response untouched", () => {
		const response = new Response(null, { status: 200 });
		Object.defineProperty(response, "webSocket", { value: {} });
		expect(withSecurityHeaders(page(), response)).toBe(response);
	});

	it("works on a response with an immutable header list", () => {
		// Response.redirect() builds a response whose headers cannot be changed, like a fetched one.
		const redirect = Response.redirect("https://site.test/posts", 301);
		expect(() => {
			redirect.headers.set("X-Test", "1");
		}).toThrow(TypeError);
		const out = withSecurityHeaders(page("/old"), redirect);
		expect(out.status).toBe(301);
		expect(out.headers.get("Location")).toBe("https://site.test/posts");
		expect(out.headers.get("Content-Security-Policy")).toBe(
			SECURITY_HEADERS["Content-Security-Policy"],
		);
	});

	describe("the policy itself", () => {
		const directives = SECURITY_HEADERS["Content-Security-Policy"].split(";").map((d) => d.trim());

		it.each([
			"base-uri 'self'",
			"object-src 'none'",
			"form-action 'self'",
			"frame-ancestors 'self'",
		])("includes %s", (directive) => {
			expect(directives).toContain(directive);
		});

		it("does not allow unsafe-eval or a wildcard source", () => {
			expect(SECURITY_HEADERS["Content-Security-Policy"]).not.toMatch(
				/unsafe-eval|\s\*(?:\s|;|$)/u,
			);
		});
	});
});
