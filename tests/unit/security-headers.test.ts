import { describe, expect, it } from "vite-plus/test";

import {
	HSTS,
	SECURITY_HEADERS,
	framedBy,
	strangerPolicy,
	withSecurityHeaders,
} from "../../src/utils/security-headers";

const page = (path = "/posts", base = "https://site.test") => new Request(`${base}${path}`);
const html = () => new Response("<p>hi</p>", { headers: { "Content-Type": "text/html" } });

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
			headers: { "Content-Type": "text/html", "X-Own": "yes" },
		});
		const out = withSecurityHeaders(page("/missing"), original);
		expect(out.status).toBe(404);
		expect(out.headers.get("Content-Type")).toBe("text/html");
		expect(out.headers.get("X-Own")).toBe("yes");
		await expect(out.text()).resolves.toBe("<p>hi</p>");
	});

	it("sends HSTS over https only", () => {
		expect(withSecurityHeaders(page(), html()).headers.get("Strict-Transport-Security")).toBe(HSTS);
		// Two years, for every name under this one.
		expect(HSTS).toBe("max-age=63072000; includeSubDomains");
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

describe("framedBy", () => {
	it("lets one other site frame a page, and changes nothing else", () => {
		const own = SECURITY_HEADERS["Content-Security-Policy"].split("; ");
		const other = framedBy("https://ink.test").split("; ");
		expect(other.filter((rule) => !own.includes(rule))).toStrictEqual([
			"frame-ancestors https://ink.test",
		]);
		expect(other).toHaveLength(own.length);
	});
});

describe("strangerPolicy", () => {
	it("lets it load pictures, films and styles, and nothing else", () => {
		const rules = strangerPolicy("https://ink.test", "abc").split("; ");
		expect(rules).toStrictEqual([
			"default-src 'none'",
			"img-src https: data:",
			"media-src https:",
			"style-src 'self' 'unsafe-inline'",
			"script-src 'nonce-abc'",
			"base-uri 'self'",
			"form-action 'none'",
			"frame-ancestors 'self' https://ink.test",
			"sandbox allow-scripts allow-popups allow-popups-to-escape-sandbox",
		]);
	});

	it("gives what another site has sent an origin of its own, and one script", () => {
		const rules = strangerPolicy("https://ink.test", "abc").split("; ");
		expect(rules).toContain("default-src 'none'");
		expect(rules).toContain("script-src 'nonce-abc'");
		expect(rules).toContain("frame-ancestors 'self' https://ink.test");
		const sandbox = rules.find((rule) => rule.startsWith("sandbox"));
		expect(sandbox).toContain("allow-scripts");
		expect(sandbox).not.toContain("allow-same-origin");
	});
});
