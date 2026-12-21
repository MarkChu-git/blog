import { expect, test } from "@playwright/test";

import { PATH, SLUG } from "../support/seed-content";
import { published, str, headersOf } from "./http-util";

// The admin UI and the authenticated API must not leak anything to an anonymous client.

const PROTECTED_GROUPS: Record<string, string[]> = {
	"content collections": [
		"/_emdash/api/content/posts",
		"/_emdash/api/content/pages",
		"/_emdash/api/content/notes",
		"/_emdash/api/content/docs",
		"/_emdash/api/content/projects",
	],
	"schema and settings": [
		"/_emdash/api/schema",
		"/_emdash/api/schema/collections",
		"/_emdash/api/settings",
	],
	"users, auth and media": [
		"/_emdash/api/users",
		"/_emdash/api/auth/me",
		"/_emdash/api/manifest",
		"/_emdash/api/media",
	],
	"taxonomies, bylines, menus, comments and plugins": [
		"/_emdash/api/taxonomies",
		"/_emdash/api/bylines",
		"/_emdash/api/menus",
		"/_emdash/api/comments",
		"/_emdash/api/plugins",
	],
};

const SEED_STRINGS = [...published("posts"), ...published("docs"), ...published("projects")]
	.map((e) => str(e.data.title))
	.filter((t) => t.length > 0);

interface ApiError {
	success: boolean;
	error?: { code: string };
	data?: unknown;
}

for (const [group, paths] of Object.entries(PROTECTED_GROUPS)) {
	test(`anonymous GET of ${group} returns no data`, async ({ request }) => {
		for (const path of paths) {
			const res = await request.get(path, { maxRedirects: 0 });
			// 401/403 for protected resources; 404 for endpoints this build does not expose.
			expect.soft([401, 403, 404], `${path} → ${res.status()}`).toContain(res.status());
			const body = await res.text();
			for (const title of SEED_STRINGS) {
				expect.soft(body, path).not.toContain(title);
			}
			expect
				.soft(body, path)
				.not.toMatch(/"(?:email|password|passwordHash|token|apiKey|secret)"\s*:/iu);
			if (res.status() === 401) {
				expect.soft(res.headers()["content-type"], path).toContain("application/json");
				const json = JSON.parse(body) as ApiError;
				expect.soft(json.success, path).toBe(false);
				expect.soft(json.error?.code, path).toBe("NOT_AUTHENTICATED");
				expect.soft(json.data, path).toBeUndefined();
			}
		}
	});
}

test("the admin entry redirects anonymous visitors to the login page", async ({ request }) => {
	for (const path of [
		"/_emdash/admin",
		"/_emdash/admin/",
		"/_emdash/admin/content/posts",
		"/_emdash/admin/settings",
	]) {
		const res = await request.get(path, { maxRedirects: 0 });
		expect.soft(res.status(), path).toBe(302);
		const location = new URL(headersOf(res).location ?? "", "http://x");
		expect.soft(location.pathname, path).toBe("/_emdash/admin/login");
		expect
			.soft(location.searchParams.get("redirect"), path)
			.toBe(new URL(path, "http://x").pathname);
		expect.soft(await res.text(), path).not.toContain("Writing");
	}
});

test("the login page is public, framed by nobody and not cached", async ({ request }) => {
	const res = await request.get("/_emdash/admin/login", { maxRedirects: 0 });
	expect(res.status()).toBe(200);
	expect(res.headers()["content-type"]).toMatch(/^text\/html/u);
	expect(res.headers()["x-frame-options"]).toBe("DENY");
	expect(res.headers()["cache-control"]).toBe("private, no-store");
	const html = await res.text();
	for (const title of SEED_STRINGS) {
		expect(html).not.toContain(title);
	}
});

test("a login redirect target cannot send the user off-site", async ({ request }) => {
	const res = await request.get("/_emdash/admin/login?redirect=https://evil.example/", {
		maxRedirects: 0,
	});
	expect(res.status()).toBeLessThan(500);
	expect(headersOf(res).location ?? "").not.toContain("evil.example");
});

test("anonymous writes to the content API are rejected", async ({ request }) => {
	for (const [method, path] of [
		["POST", "/_emdash/api/content/posts"],
		["PUT", `/_emdash/api/content/posts/${SLUG.post}`],
		["PATCH", `/_emdash/api/content/posts/${SLUG.post}`],
		["DELETE", `/_emdash/api/content/posts/${SLUG.post}`],
		["POST", "/_emdash/api/media"],
		["POST", "/_emdash/api/settings"],
	] as const) {
		const res = await request.fetch(path, {
			method,
			data: { title: "pwned" },
			headers: { "X-EmDash-Request": "1" },
			maxRedirects: 0,
		});
		expect.soft(res.status(), `${method} ${path}`).toBeGreaterThanOrEqual(400);
		expect.soft(res.status(), `${method} ${path}`).toBeLessThan(500);
	}
	const after = await request.get(PATH.post);
	expect(after.status()).toBe(200);
	expect(await after.text()).not.toContain("pwned");
});

test("setup status is public but reveals only whether setup is needed", async ({ request }) => {
	const res = await request.get("/_emdash/api/setup/status");
	expect(res.status()).toBe(200);
	expect(await res.json()).toEqual({ success: true, data: { needsSetup: false } });
});

test("the dev bypass and account-creation endpoints are closed once the site is set up", async ({
	request,
}) => {
	for (const path of [
		"/_emdash/api/setup/dev-bypass",
		"/_emdash/api/setup/dev-bypass?redirect=/",
	]) {
		const res = await request.get(path, { maxRedirects: 0 });
		expect.soft(res.status(), path).toBeGreaterThanOrEqual(400);
		expect.soft(res.headers()["set-cookie"], path).toBeUndefined();
	}
	for (const path of [
		"/_emdash/api/setup/admin",
		"/_emdash/api/setup",
		"/_emdash/api/auth/signup",
	]) {
		const res = await request.fetch(path, {
			method: "POST",
			data: { email: "attacker@example.com", name: "x" },
			headers: { "X-EmDash-Request": "1" },
			maxRedirects: 0,
		});
		expect.soft(res.status(), path).toBeGreaterThanOrEqual(400);
		expect.soft(res.status(), path).toBeLessThan(500);
		expect.soft(res.headers()["set-cookie"], path).toBeUndefined();
	}
});

test("a missing media file is a clean 404, not a 500", async ({ request }) => {
	const res = await request.get("/_emdash/api/media/file/does-not-exist.png", { maxRedirects: 0 });
	expect(res.status()).toBeGreaterThanOrEqual(400);
	expect(res.status()).toBeLessThan(500);
});

test("API errors are JSON with the shared envelope and no stack traces", async ({ request }) => {
	for (const path of ["/_emdash/api/content/posts", "/_emdash/api/search", "/_emdash/api/nope"]) {
		const res = await request.get(path, { maxRedirects: 0 });
		const body = await res.text();
		expect.soft(body, path).not.toMatch(/\bat \S+ \(|node_modules|\.ts:\d+/u);
		if (res.headers()["content-type"]?.includes("json")) {
			expect.soft((JSON.parse(body) as ApiError).success, path).toBe(false);
		}
	}
});

test("cookies are not set for anonymous page or API reads", async ({ request }) => {
	for (const path of ["/", "/posts", "/_emdash/api/search?q=static", "/_emdash/admin/login"]) {
		const res = await request.get(path, { maxRedirects: 0 });
		expect.soft(res.headers()["set-cookie"], path).toBeUndefined();
	}
});
