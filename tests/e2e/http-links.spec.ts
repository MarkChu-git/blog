import { expect, test, type APIRequestContext } from "@playwright/test";

import { PATH } from "../support/picks";
import { attrValues, fetchPath, internalRefs, textOf } from "./http-util";
import { ROUTES } from "./routes";

// Every same-site reference found in the HTML of every route must resolve. References are
// fetched once per worker and shared between routes; redirects are not followed, so a link that
// bounces through a redirect is reported as broken rather than silently working.

interface Probe {
	status: number;
	contentType: string;
	cacheControl: string;
}

const probes = new Map<string, Probe>();

async function probe(request: APIRequestContext, url: string) {
	const hit = probes.get(url);
	if (hit) {
		return hit;
	}
	const res = await request.get(url, { maxRedirects: 0 });
	const out = {
		status: res.status(),
		contentType: res.headers()["content-type"] ?? "",
		cacheControl: res.headers()["cache-control"] ?? "",
	};
	probes.set(url, out);
	return out;
}

const EXPECTED_TYPE: Partial<Record<string, RegExp>> = {
	css: /^text\/css\b/u,
	js: /^(?:text|application)\/javascript\b/u,
	woff2: /^font\/woff2$|^application\/(?:font-woff2|octet-stream)$/u,
	svg: /^image\/svg\+xml\b/u,
	png: /^image\/png$/u,
	jpg: /^image\/jpeg$/u,
	webp: /^image\/webp$/u,
};

test("every internal link, stylesheet, script, image and font on every route resolves", async ({
	request,
}) => {
	const broken: string[] = [];
	for (const path of ROUTES) {
		const { body } = await fetchPath(request, path);
		const urls = new Set(
			internalRefs(body)
				.map((r) => r.url.replace(/#.*$/u, ""))
				.filter((u) => u.length > 0),
		);
		expect(urls.size, `references found on ${path}`).toBeGreaterThan(3);
		for (const url of urls) {
			const { status } = await probe(request, url);
			if (status !== 200) {
				broken.push(`${path} → ${status} ${url}`);
			}
		}
	}
	expect(broken).toEqual([]);
});

test("every hashed /_astro asset linked from any page is served with the right type and immutable cache", async ({
	request,
}) => {
	const assets = new Set<string>();
	for (const path of ROUTES) {
		const { body } = await fetchPath(request, path);
		for (const { url } of internalRefs(body)) {
			if (url.startsWith("/_astro/")) {
				assets.add(url.replace(/#.*$/u, ""));
			}
		}
		for (const m of body.matchAll(/url\("(\/_astro\/[^"]+)"\)/gu)) {
			assets.add(m[1]);
		}
	}
	expect(assets.size).toBeGreaterThan(5);
	const problems: string[] = [];
	for (const url of assets) {
		const res = await probe(request, url);
		const ext = url.split("?")[0].split(".").at(-1) ?? "";
		const expected = EXPECTED_TYPE[ext];
		if (res.status !== 200) {
			problems.push(`${res.status} ${url}`);
		}
		if (expected && !expected.test(res.contentType)) {
			problems.push(`content-type "${res.contentType}" for ${url}`);
		}
		if (!/max-age=31536000/u.test(res.cacheControl) || !/immutable/u.test(res.cacheControl)) {
			problems.push(`cache-control "${res.cacheControl}" for ${url}`);
		}
	}
	expect(problems).toEqual([]);
});

test("stylesheets linked from pages are non-empty CSS", async ({ request }) => {
	const sheets = new Set<string>();
	for (const path of ["/", "/posts", PATH.post, "/docs"]) {
		const { body } = await fetchPath(request, path);
		for (const href of attrValues(body, "link", "href")) {
			if (href.endsWith(".css")) {
				sheets.add(href);
			}
		}
	}
	expect(sheets.size).toBeGreaterThan(1);
	for (const href of sheets) {
		const res = await request.get(href);
		expect(res.status(), href).toBe(200);
		const css = await textOf(res);
		expect(css.length, href).toBeGreaterThan(200);
	}
});

test("JavaScript modules referenced by islands are served as JavaScript", async ({ request }) => {
	const { body } = await fetchPath(request, PATH.post);
	const urls = [...body.matchAll(/(?:component-url|renderer-url)="([^"]+)"/gu)].map((m) => m[1]);
	expect(urls.length).toBeGreaterThan(1);
	for (const url of urls) {
		const res = await request.get(url);
		expect(res.status(), url).toBe(200);
		expect(res.headers()["content-type"], url).toMatch(/javascript/u);
	}
});
