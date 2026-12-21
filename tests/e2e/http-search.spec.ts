import { expect, test, type APIRequestContext } from "@playwright/test";

import { PATH, SLUG } from "../support/seed-content";
import {
	SITE,
	attrValues,
	drafts,
	published,
	str,
	titleOf,
	visibleText,
	bodyOf,
	finalStatusOf,
	statusOf,
} from "./http-util";

// The EmDash search API (/_emdash/api/search) and the server-rendered /search page.

interface SearchItem {
	url: string;
	collection: string;
	id: string;
	slug: string;
	locale: string;
	title: string;
	snippet: string;
	score: number;
}

interface ErrorBody {
	success: false;
	error: { code: string; details: { issues: { path: string }[] } };
}

interface SearchOk {
	success: true;
	data: { items: SearchItem[] };
}

const api = (q: string, extra = "") => `/_emdash/api/search?q=${encodeURIComponent(q)}${extra}`;

async function search(request: APIRequestContext, q: string, extra = "") {
	const res = await request.get(api(q, extra));
	return { res, json: (await res.json()) as SearchOk };
}

test.describe("search API", () => {
	test("returns the documented envelope and item shape", async ({ request }) => {
		const { res, json } = await search(request, "static");
		expect(res.status()).toBe(200);
		expect(res.headers()["content-type"]).toContain("application/json");
		expect(json.success).toBe(true);
		expect(json.data.items.length).toBeGreaterThan(0);
		for (const item of json.data.items) {
			expect(item).toEqual({
				url: expect.stringMatching(/^\/[a-z]+\/[a-z0-9-]+$/u),
				collection: expect.any(String),
				id: expect.stringMatching(/^[0-9A-Z]{26}$/u),
				slug: expect.any(String),
				locale: expect.any(String),
				title: expect.any(String),
				snippet: expect.any(String),
				score: expect.any(Number),
			});
			expect(item.score).toBeGreaterThan(0);
			expect(item.score).toBeLessThanOrEqual(1);
		}
	});

	test("ranks the best match first and orders by descending score", async ({ request }) => {
		const { json } = await search(request, "static");
		expect(json.data.items[0].slug).toBe(SLUG.post);
		const scores = json.data.items.map((i) => i.score);
		expect(scores).toEqual([...scores].toSorted((a, b) => b - a));
	});

	test("every result URL is /<collection>/<slug> and resolves to a page", async ({ request }) => {
		const { json } = await search(request, "static");
		for (const item of json.data.items) {
			expect(item.url).toBe(`/${item.collection}/${item.slug}`);
			expect.soft(await statusOf(request, item.url), item.url).toBe(200);
		}
	});

	test("snippets highlight matches with <mark> and escape every other character", async ({
		request,
	}) => {
		const { json } = await search(request, "static");
		for (const { snippet } of json.data.items) {
			expect(snippet).toContain("<mark>static</mark>");
			const withoutMarks = snippet.replaceAll(/<\/?mark>/gu, "");
			expect(withoutMarks).not.toMatch(/[<>]/u);
			expect(withoutMarks).not.toMatch(/&(?!(?:amp|lt|gt|quot|#\d+);)/u);
		}
	});

	test("matching is case-insensitive", async ({ request }) => {
		const lower = await search(request, "static");
		const upper = await search(request, "STATIC");
		expect(upper.json.data.items.map((i) => i.id)).toEqual(lower.json.data.items.map((i) => i.id));
	});

	test("limit caps the number of results", async ({ request }) => {
		const all = await search(request, "the");
		expect(all.json.data.items.length).toBeGreaterThan(2);
		const one = await search(request, "the", "&limit=1");
		expect(one.json.data.items).toHaveLength(1);
		expect(one.json.data.items[0].id).toBe(all.json.data.items[0].id);
		const two = await search(request, "the", "&limit=2");
		expect(two.json.data.items).toHaveLength(2);
	});

	test("the collections filter restricts the result set", async ({ request }) => {
		const { json } = await search(request, "the", "&collections=projects");
		expect(json.data.items.length).toBeGreaterThan(0);
		for (const item of json.data.items) {
			expect(item.collection).toBe("projects");
		}
	});

	test("a query without hits is an empty 200, not an error", async ({ request }) => {
		const { res, json } = await search(request, "zzzzqqqqxxxx");
		expect(res.status()).toBe(200);
		expect(json.data.items).toEqual([]);
	});

	test("draft content is never searchable", async ({ request }) => {
		for (const draft of drafts("posts")) {
			const { json } = await search(request, str(draft.data.title));
			expect(json.data.items.map((i) => i.slug)).not.toContain(draft.slug);
		}
	});

	test("published titles are findable by their own title", async ({ request }) => {
		for (const post of published("posts").slice(0, 5)) {
			const { json } = await search(request, str(post.data.title));
			expect
				.soft(
					json.data.items.map((i) => i.slug),
					str(post.data.title),
				)
				.toContain(post.slug);
		}
	});

	test("an empty query is a 400 VALIDATION_ERROR naming the field", async ({ request }) => {
		const res = await request.get("/_emdash/api/search?q=");
		expect(res.status()).toBe(400);
		const json = (await res.json()) as ErrorBody;
		expect(json.success).toBe(false);
		expect(json.error.code).toBe("VALIDATION_ERROR");
		expect(json.error.details.issues[0].path).toBe("q");
	});

	test("a missing query is a 400, not a 500", async ({ request }) => {
		const res = await request.get("/_emdash/api/search");
		expect(res.status()).toBe(400);
		expect(((await res.json()) as ErrorBody).error.code).toBe("VALIDATION_ERROR");
	});

	test("an out-of-range or malformed limit is a 400 naming the limit field", async ({
		request,
	}) => {
		for (const limit of ["0", "-5", "1000", "abc", "1.5"]) {
			const res = await request.get(`/_emdash/api/search?q=static&limit=${limit}`);
			expect.soft(res.status(), `limit=${limit}`).toBe(400);
			const json = (await res.json()) as ErrorBody;
			expect.soft(json.error.details.issues[0].path, `limit=${limit}`).toBe("limit");
		}
	});

	test("special characters, operators, unicode and SQL never cause a server error", async ({
		request,
	}) => {
		for (const q of [
			`"`,
			"'",
			"%",
			"*",
			"-",
			"(",
			")",
			'"unterminated',
			"AND OR NOT",
			"NEAR(a b)",
			String.raw`\\`,
			"a:b",
			"日本語 テスト",
			"émoji 🎉",
			"; DROP TABLE ec_posts; --",
			"' OR 1=1 --",
		]) {
			const res = await request.get(api(q));
			expect.soft(res.status(), JSON.stringify(q)).toBeLessThan(500);
			expect.soft(res.headers()["content-type"], JSON.stringify(q)).toContain("application/json");
			expect.soft(typeof ((await res.json()) as { success: unknown }).success).toBe("boolean");
		}
		// The data is still intact afterwards.
		const after = await search(request, "static");
		expect(after.json.data.items.length).toBeGreaterThan(0);
	});

	test("a 10,000 character query is handled without a server error", async ({ request }) => {
		const res = await request.get(api("a".repeat(10_000)));
		expect(res.status()).toBeLessThan(500);
		if (res.status() === 200) {
			expect(((await res.json()) as SearchOk).data.items).toEqual([]);
		}
	});

	test("XSS payloads are never echoed as live markup in JSON snippets", async ({ request }) => {
		for (const payload of [
			"<script>alert(1)</script>",
			'"><img src=x onerror=alert(1)>',
			"static<svg onload=alert(1)>",
		]) {
			const res = await request.get(api(payload));
			expect(res.status()).toBeLessThan(500);
			expect(res.headers()["x-content-type-options"]).toBe("nosniff");
			expect(res.headers()["content-type"]).toContain("application/json");
			const body = await res.text();
			expect(body).not.toContain("<script>alert(1)");
			expect(body).not.toContain("<img src=x");
			expect(body).not.toContain("<svg onload");
		}
	});

	test("write methods on the search endpoint are not accepted", async ({ request }) => {
		for (const method of ["POST", "PUT", "DELETE"] as const) {
			const res = await request.fetch(api("static"), { method, data: {} });
			expect.soft(res.status(), method).toBeGreaterThanOrEqual(400);
			expect.soft(res.status(), method).toBeLessThan(500);
		}
	});
});

test.describe("/search page", () => {
	test("renders a GET form with a q input pointing at /search", async ({ request }) => {
		const html = await bodyOf(request, "/search");
		const form = /<form\b[^>]*>/u.exec(html)?.[0] ?? "";
		expect(form).toMatch(/method="get"/iu);
		expect(form).toMatch(/action="\/search"/u);
		expect(html).toMatch(/<input\b[^>]*name="q"/u);
		expect(titleOf(html)).toContain(SITE.title);
	});

	test("lists server-rendered results as links to the matching posts", async ({ request }) => {
		const html = await bodyOf(request, "/search?q=static");
		expect(titleOf(html)).toContain("Search: static");
		expect(attrValues(html, "a", "href")).toContain(PATH.post);
		expect(html).toMatch(/<input\b[^>]*value="static"/u);
	});

	test("shows a no-results message and no result links for a miss", async ({ request }) => {
		const html = await bodyOf(request, "/search?q=zzzzqqqqxxxx");
		expect(visibleText(html)).toContain('No results for "zzzzqqqqxxxx"');
		expect(attrValues(html, "a", "href").filter((h) => h.startsWith("/posts/"))).toEqual([]);
	});

	test("reflected XSS payloads are HTML-escaped in title, input and message", async ({
		request,
	}) => {
		for (const [payload, forbidden] of [
			["<script>alert(1)</script>", "<script>alert(1)"],
			['"><img src=x onerror=alert(1)>', "<img src=x"],
			["</title><script>alert(1)</script>", "</title><script>alert(1)"],
			["' autofocus onfocus=alert(1) x='", "' autofocus onfocus=alert(1)"],
		] as const) {
			const res = await request.get(`/search?q=${encodeURIComponent(payload)}`);
			expect.soft(res.status(), payload).toBe(200);
			const html = await res.text();
			expect.soft(html, payload).not.toContain(forbidden);
			expect.soft(html.match(/<title\b/giu), payload).toHaveLength(1);
			const input = /<input\b[^>]*name="q"[^>]*>/u.exec(html)?.[0] ?? "";
			expect.soft(input, payload).not.toContain(payload);
			expect.soft(attrValues(input, "input", "value")[0], payload).toBe(payload);
		}
	});

	test("an empty or very long q does not break the page", async ({ request }) => {
		expect(await finalStatusOf(request, "/search?q=")).toBe(200);
		expect(await finalStatusOf(request, "/search?q=%20%20")).toBe(200);
		const long = await request.get(`/search?q=${"a".repeat(8000)}`);
		expect(long.status()).toBeLessThan(500);
	});

	test("a query the full-text index cannot parse shows no results instead of a 500", async ({
		request,
	}) => {
		for (const q of [
			"NEAR(a%20b,%20x)",
			"NEAR(a%20b,%201e3)",
			'"',
			"%22%22%22",
			"NEAR(",
			"*",
			"%EF%BF%BE",
		]) {
			const res = await request.get(`/search?q=${q}`);
			expect.soft(res.status(), q).toBe(200);
			const html = await res.text();
			expect.soft(html, q).toContain("</html>");
			expect.soft(attrValues(html, "a", "href").filter((h) => h.startsWith("/posts/"))).toEqual([]);
		}
	});

	test("control characters are dropped from the query instead of reaching the index", async ({
		request,
	}) => {
		const res = await request.get("/search?q=%00static");
		expect(res.status()).toBe(200);
		const hrefs = attrValues(await res.text(), "a", "href").filter((h) => h.startsWith("/posts/"));
		expect(hrefs).toContain(PATH.post);
	});

	test("repeated and unknown query parameters are tolerated", async ({ request }) => {
		const res = await request.get("/search?q=static&q=notes&foo=bar&page=999");
		expect(res.status()).toBe(200);
		expect(await res.text()).toContain("</html>");
	});
});
