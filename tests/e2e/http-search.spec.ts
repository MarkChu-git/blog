import { expect, test, type APIRequestContext } from "@playwright/test";

import { PATH, TITLE } from "../support/picks";
import {
	SITE,
	attrValues,
	drafts,
	plain,
	published,
	titleOf,
	visibleText,
	bodyOf,
	finalStatusOf,
} from "./http-util";

// Search: what the palette asks (/search.json), and the server-rendered /search page.

interface Hit {
	collection: string;
	title: string;
	url: string;
	snippet: string;
}

const api = (q: string) => `/search.json?q=${encodeURIComponent(q)}`;

async function search(request: APIRequestContext, q: string) {
	const res = await request.get(api(q));
	const { items } = (await res.json()) as { items: Hit[] };
	return { res, items };
}

test.describe("the results for the palette", () => {
	test("are JSON with an address, a title and a passage each", async ({ request }) => {
		const { res, items } = await search(request, "static");
		expect(res.status()).toBe(200);
		expect(res.headers()["content-type"]).toContain("application/json");
		expect(items.length).toBeGreaterThan(1);
		for (const item of items) {
			expect(item).toEqual({
				collection: expect.stringMatching(/^(?:posts|docs|notes)$/u),
				title: expect.any(String),
				url: expect.stringMatching(/^\/[a-z]+[/#][a-z0-9-]+$/u),
				snippet: expect.any(String),
			});
			expect.soft(await finalStatusOf(request, item.url), item.url).toBe(200);
		}
	});

	test("have the best match first: a title counts more than a mention", async ({ request }) => {
		const { items } = await search(request, "static");
		expect(items[0].url).toBe(PATH.post);
	});

	test("mark what was found and escape every other character", async ({ request }) => {
		const { items } = await search(request, "static");
		for (const { snippet } of items) {
			expect(snippet).toMatch(/<mark>static<\/mark>/iu);
			const withoutMarks = snippet.replaceAll(/<\/?mark>/gu, "");
			expect(withoutMarks).not.toMatch(/[<>]/u);
			expect(withoutMarks).not.toMatch(/&(?!(?:amp|lt|gt|quot|apos|#\d+);)/u);
		}
	});

	test("do not depend on capital letters", async ({ request }) => {
		const lower = await search(request, "static");
		const upper = await search(request, "STATIC");
		expect(upper.items).toEqual(lower.items);
	});

	test("have every word of the query in them", async ({ request }) => {
		const { items } = await search(request, "static irony");
		expect(items.map(({ url }) => url)).toEqual([PATH.post]);
	});

	test("are few enough for the palette", async ({ request }) => {
		const { items } = await search(request, "the");
		expect(items).toHaveLength(8);
	});

	test("reach notes and docs too", async ({ request }) => {
		const note = await search(request, plain(published("notes")[0].markdown).slice(0, 20));
		expect(note.items.map(({ collection }) => collection)).toContain("notes");
		const doc = await search(request, TITLE.docDeploy);
		expect(doc.items.map(({ url }) => url)).toContain(PATH.docDeploy);
	});

	test("are none, and no error, for no query and for no match", async ({ request }) => {
		for (const path of ["/search.json", "/search.json?q=", api("zzzzqqqqxxxx")]) {
			const res = await request.get(path);
			expect.soft(res.status(), path).toBe(200);
			expect.soft(await res.json(), path).toEqual({ items: [] });
		}
	});

	test("never have a draft, or what is in no list", async ({ request }) => {
		for (const { title } of [...drafts("posts"), { title: TITLE.blocks }]) {
			const { items } = await search(request, title);
			expect(items.map((i) => i.title)).not.toContain(title);
		}
	});

	test("have a post by its own title", async ({ request }) => {
		for (const { title, slug } of published("posts").slice(0, 5)) {
			const { items } = await search(request, title);
			expect.soft(items[0]?.url, title).toBe(`/posts/${slug}`);
		}
	});

	test("take signs and operators as what they are, and never fail", async ({ request }) => {
		for (const q of [
			`"`,
			"'",
			"%",
			"*",
			"-",
			"(",
			'"unterminated',
			"AND OR NOT",
			"!static",
			"^static",
			"static | notes",
			String.raw`\\`,
			"a:b",
			"日本語 テスト",
			"émoji 🎉",
			"' OR 1=1 --",
			"a".repeat(8000),
		]) {
			const { res, items } = await search(request, q);
			expect.soft(res.status(), q.slice(0, 40)).toBe(200);
			expect.soft(Array.isArray(items)).toBe(true);
		}
	});

	test("never echo a payload as live markup", async ({ request }) => {
		for (const payload of [
			"<script>alert(1)</script>",
			'"><img src=x onerror=alert(1)>',
			"static<svg onload=alert(1)>",
		]) {
			const res = await request.get(api(payload));
			expect(res.status()).toBe(200);
			expect(res.headers()["x-content-type-options"]).toBe("nosniff");
			expect(res.headers()["content-type"]).toContain("application/json");
			expect(await res.text()).not.toMatch(/<(?:script|img|svg)/u);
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
			// Between the quotes of an attribute a "<" is only a character.
			const outside = html.replaceAll(/[=]"[^"]*"/gu, '=""');
			expect.soft(outside, payload).not.toContain(forbidden);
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

	test("a query of signs shows no results instead of a 500", async ({ request }) => {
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
