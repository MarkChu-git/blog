import { expect, test } from "@playwright/test";

import {
	ENTRY_ROUTES,
	PAGE_ROUTES,
	SITE,
	attrValues,
	fetchPath,
	jsonLdBlocks,
	markupOnly,
	metaContent,
	titleOf,
	visibleText,
	statusOf,
} from "./http-util";

// HTTP-level checks of every public page: status, content type, markup shape, leaked values and
// search/social metadata. No browser is involved, so these run in milliseconds each.

const ISO_DATE = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2})$/u;

const LEAKS = [/\bundefined\b/u, /\[object Object\]/u, /\bNaN\b/u, /\bnull\b/u];

for (const path of PAGE_ROUTES) {
	test.describe(path, () => {
		test("is a well-formed, leak-free 200 HTML document (GET and HEAD)", async ({ request }) => {
			const get = await fetchPath(request, path);
			expect(get.status).toBe(200);
			expect(get.headers["content-type"]).toMatch(/^text\/html\b/u);

			const head = await request.head(path, { maxRedirects: 0 });
			expect(head.status()).toBe(200);
			expect(head.headers()["content-type"]).toBe(get.headers["content-type"]);
			const headBody = await head.body();
			expect(headBody.length).toBe(0);

			const markup = markupOnly(get.body);
			expect(markup.trimStart().slice(0, 15).toLowerCase()).toBe("<!doctype html>");
			for (const tag of ["html", "head", "body", "title", "main"]) {
				expect(markup.match(new RegExp(`<${tag}\\b`, "giu")), `<${tag}> count`).toHaveLength(1);
			}
			expect(markup.match(/<\/html>/giu)).toHaveLength(1);
			expect(markup).toMatch(/<meta charset="utf-8"/iu);
			expect(markup).toMatch(/<html lang="[a-z]{2}/u);
			expect(metaContent(markup, "viewport")).toContain("width=device-width");
			expect(titleOf(markup)).toContain(SITE.title);

			const ids = attrValues(markup, "[a-z0-9-]+", "id");
			expect(
				ids.filter((id, i) => ids.indexOf(id) !== i),
				"duplicate id attributes",
			).toEqual([]);

			// A text may well say "undefined" about code.
			const text = visibleText(get.body.replaceAll(/<code\b.*?<\/code>/gsu, ""));
			for (const leak of LEAKS) {
				expect(text, `visible text matches ${leak}`).not.toMatch(leak);
			}
			const attrs = ["href", "src", "alt", "aria-label", "content"].flatMap((attr) =>
				attrValues(markup, "[a-z]+", attr),
			);
			expect(
				attrs.filter((v) => /(?:^|\/)(?:undefined|null|NaN)$|\[object Object\]/u.test(v)),
			).toEqual([]);
		});

		test("has a canonical URL for its own path, social tags and parseable JSON-LD", async ({
			request,
		}) => {
			const { body } = await fetchPath(request, path);

			const canonicalTags = [...body.matchAll(/<link\b[^>]*\brel="canonical"[^>]*>/giu)];
			expect(canonicalTags, "exactly one canonical link").toHaveLength(1);
			const url = new URL(/\shref="([^"]*)"/u.exec(canonicalTags[0][0])?.[1] ?? "");
			expect(url.pathname).toBe(path);
			expect(url.search + url.hash).toBe("");

			const ogUrl = metaContent(body, "og:url");
			expect(ogUrl, "og:url present").toBeDefined();
			expect(new URL(ogUrl ?? "").pathname).toBe(path);
			expect(metaContent(body, "og:title")?.length).toBeGreaterThan(1);
			expect(metaContent(body, "og:type")).toMatch(/^(?:website|article)$/u);
			expect(metaContent(body, "og:site_name")).toBe(SITE.title);
			expect(metaContent(body, "twitter:card")).toBeTruthy();
			expect(metaContent(body, "description")?.length ?? 0).toBeGreaterThan(9);

			// Declared social images must be absolute URLs, and same-origin ones must resolve.
			for (const key of ["og:image", "twitter:image"]) {
				const image = metaContent(body, key);
				if (image !== undefined) {
					const imageUrl = new URL(image);
					if (imageUrl.origin === url.origin) {
						expect(await statusOf(request, imageUrl.pathname), image).toBe(200);
					}
				}
			}

			const blocks = jsonLdBlocks(body);
			expect(blocks.length).toBeGreaterThan(0);
			for (const raw of blocks) {
				const ld = JSON.parse(raw) as Record<string, unknown>;
				expect(ld["@context"]).toBe("https://schema.org");
				expect(typeof ld["@type"]).toBe("string");
				expect(typeof ld["@id"]).toBe("string");
				expect(new URL(String(ld.url)).origin).toBe(url.origin);
				if (ld["@type"] === "BlogPosting") {
					expect(typeof ld.headline).toBe("string");
					expect(new URL(String(ld.url)).pathname).toBe(path);
					for (const key of ["datePublished", "dateModified"]) {
						if (key in ld) {
							expect(String(ld[key])).toMatch(ISO_DATE);
						}
					}
				}
			}
		});
	});
}

test("entry pages declare their type as article in Open Graph", async ({ request }) => {
	for (const path of ENTRY_ROUTES.filter((r) => r.startsWith("/posts/"))) {
		const { body } = await fetchPath(request, path);
		expect.soft(metaContent(body, "og:type"), path).toBe("article");
		expect.soft(metaContent(body, "article:published_time"), path).toMatch(ISO_DATE);
	}
});
