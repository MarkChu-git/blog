import { readFileSync } from "node:fs";

import type { APIRequestContext, APIResponse } from "@playwright/test";

import { isPageOfItsOwn } from "../support/page-words";
import { seedIn } from "../support/seed-locale";

interface SeedEntry {
	slug: string;
	status?: string;
	data: Record<string, unknown>;
	taxonomies?: Record<string, string[] | undefined>;
}

interface SeedTaxonomy {
	name: string;
	terms?: { slug: string; label: string }[];
}

interface Seed {
	settings: { title: string; tagline: string };
	content: Record<string, SeedEntry[] | undefined>;
	taxonomies: SeedTaxonomy[];
}

export const seed = seedIn(JSON.parse(readFileSync("seed/seed.json", "utf8")) as Seed);

/** Site title and tagline from the seed settings. */
export const SITE = seed.settings;

const entries = (collection: string): SeedEntry[] => seed.content[collection] ?? [];

/** Entries with `status: "published"` in the seed. */
export const published = (collection: string): SeedEntry[] =>
	entries(collection).filter((e) => e.status === "published");

/** Entries that must never be public. */
export const drafts = (collection: string): SeedEntry[] =>
	entries(collection).filter((e) => e.status !== "published");

export const termsOf = (taxonomy: string): { slug: string; label: string }[] =>
	seed.taxonomies.find((t) => t.name === taxonomy)?.terms ?? [];

export const str = (value: unknown): string => (typeof value === "string" ? value : "");

/** Every public page route that the seed produces, with the published entries only. */
export const PAGE_ROUTES: string[] = [
	"/",
	"/posts",
	"/notes",
	"/series",
	"/projects",
	"/docs",
	"/search",
	"/archive",
	...published("pages")
		.filter((e) => isPageOfItsOwn(e.slug))
		.map((e) => `/pages/${e.slug}`),
	...published("posts").map((e) => `/posts/${e.slug}`),
	...published("projects").map((e) => `/projects/${e.slug}`),
	...published("docs").map((e) => `/docs/${e.slug}`),
	...termsOf("category").map((t) => `/category/${t.slug}`),
	...termsOf("tag").map((t) => `/tag/${t.slug}`),
	...termsOf("series").map((t) => `/series/${t.slug}`),
];

/** Routes that render a single entry (and so must carry article-style metadata). */
export const ENTRY_ROUTES = PAGE_ROUTES.filter((r) =>
	/^\/(?:posts|docs|projects|pages)\/[^/]+$/u.test(r),
);

/** Response headers where any name may be missing. */
export type Headers = Record<string, string | undefined>;

/** The headers of a Playwright response, typed so absent headers can be asserted. */
export const headersOf = (res: APIResponse): Headers => res.headers();

export interface Fetched {
	status: number;
	headers: Headers;
	body: string;
}

/** Response body as text (keeps call sites free of `(await x).y`). */
export function textOf(res: APIResponse): Promise<string> {
	return res.text();
}

/** Response body parsed as JSON of the caller's expected shape. */
export function jsonOf<T>(res: APIResponse): Promise<T> {
	return res.json() as Promise<T>;
}

/** Status of a GET (redirects are not followed). */
export async function statusOf(request: APIRequestContext, path: string): Promise<number> {
	const res = await request.get(path, { maxRedirects: 0 });
	return res.status();
}

/** Status of a GET that follows redirects. */
export async function finalStatusOf(request: APIRequestContext, path: string): Promise<number> {
	const res = await request.get(path);
	return res.status();
}

/** Cached, redirect-free body of a page. */
export async function pageBody(request: APIRequestContext, path: string): Promise<string> {
	const { body } = await fetchPath(request, path);
	return body;
}

/** Body text of a GET that follows redirects. */
export async function bodyOf(request: APIRequestContext, path: string): Promise<string> {
	const res = await request.get(path);
	return textOf(res);
}

const cache = new Map<string, Fetched>();

/** GET a path without following redirects; the result is cached for the life of the worker. */
export async function fetchPath(request: APIRequestContext, path: string): Promise<Fetched> {
	const hit = cache.get(path);
	if (hit) {
		return hit;
	}
	const res = await request.get(path, { maxRedirects: 0 });
	const out = { status: res.status(), headers: headersOf(res), body: await textOf(res) };
	cache.set(path, out);
	return out;
}

/**
 * Cut every `<tag ...>...</tag ...>` block (or comment) out of `html` and put `replacement` in its
 * place. A linear scan, not a regular expression: browsers accept `</script >`, `</SCRIPT x>` and
 * `--!>` as terminators, which regex-based "sanitising" famously misses.
 */
function cutBlocks(html: string, open: string, close: string, replacement: string): string {
	const lower = html.toLowerCase();
	let out = "";
	let from = 0;
	for (;;) {
		const start = lower.indexOf(open, from);
		if (start === -1) {
			break;
		}
		const end = lower.indexOf(close, start + open.length);
		if (end === -1) {
			// Unterminated: browsers treat the rest of the document as the block.
			out += html.slice(from, start) + replacement;
			return out;
		}
		const after = lower.indexOf(">", end);
		out += html.slice(from, start) + replacement;
		from = after === -1 ? html.length : after + 1;
	}
	return out + html.slice(from);
}

/** Cut a comment (`<!-- ... -->` or the `--!>` form) out of `html`. */
function cutComments(html: string): string {
	let out = "";
	let from = 0;
	for (;;) {
		const start = html.indexOf("<!--", from);
		if (start === -1) {
			break;
		}
		const plain = html.indexOf("-->", start + 4);
		const bang = html.indexOf("--!>", start + 4);
		out += html.slice(from, start);
		if (plain === -1 && bang === -1) {
			return out;
		}
		const useBang = plain === -1 || (bang !== -1 && bang < plain);
		from = useBang ? bang + 4 : plain + 3;
	}
	return out + html.slice(from);
}

/** Remove scripts, styles and comments so assertions look at what a reader (or crawler) sees. */
export function visibleText(html: string): string {
	const stripped = cutComments(
		cutBlocks(cutBlocks(html, "<script", "</script", " "), "<style", "</style", " "),
	);
	return decodeEntities(stripped.replaceAll(/<[^>]+>/gu, " ")).replaceAll(/\s+/gu, " ");
}

/** The document with inline scripts, styles and comments removed (they may mention `<html>`). */
export function markupOnly(html: string): string {
	return cutComments(
		cutBlocks(
			cutBlocks(html, "<script", "</script", "<script></script>"),
			"<style",
			"</style",
			"<style></style>",
		),
	);
}

const ENTITIES: Record<string, string> = {
	amp: "&",
	lt: "<",
	gt: ">",
	quot: '"',
	apos: "'",
	"#39": "'",
};

export function decodeEntities(text: string): string {
	return text.replaceAll(/&(#x?[0-9a-f]+|[a-z]+);/giu, (whole, name: string) => {
		if (name.startsWith("#x")) {
			return String.fromCodePoint(Number(`0x${name.slice(2)}`));
		}
		if (name.startsWith("#") && !(name in ENTITIES)) {
			return String.fromCodePoint(Number(name.slice(1)));
		}
		return ENTITIES[name] ?? whole;
	});
}

/** All values of an attribute on tags matching `tag` (case-insensitive, double or single quoted). */
export function attrValues(html: string, tag: string, attr: string): string[] {
	const out: string[] = [];
	// nosemgrep: detect-non-literal-regexp -- test helper; tag and attr are fixed literals at every call site
	const tagRe = new RegExp(`<${tag}\\b[^>]*>`, "giu");
	for (const m of html.matchAll(tagRe)) {
		// nosemgrep: detect-non-literal-regexp -- test helper; attr is a fixed literal at every call site
		const a = new RegExp(`\\s${attr}=(?:"([^"]*)"|'([^']*)')`, "iu").exec(m[0]);
		const value = a?.[1] ?? a?.[2];
		if (value !== undefined) {
			out.push(decodeEntities(value));
		}
	}
	return out;
}

/** `content` of a `<meta name=... | property=...>` tag, or undefined. */
export function metaContent(html: string, key: string): string | undefined {
	for (const m of html.matchAll(/<meta\b[^>]*>/giu)) {
		const tag = m[0];
		const name = /\s(?:name|property)="([^"]*)"/iu.exec(tag)?.[1];
		if (name === key) {
			const content = /\scontent="([^"]*)"/iu.exec(tag)?.[1];
			return content === undefined ? undefined : decodeEntities(content);
		}
	}
	return undefined;
}

export function titleOf(html: string): string {
	return decodeEntities(/<title[^>]*>([\s\S]*?)<\/title>/iu.exec(html)?.[1] ?? "").trim();
}

export function jsonLdBlocks(html: string): string[] {
	return [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/gu)].map(
		(m) => m[1],
	);
}

/** Every same-site-relative reference a browser would fetch or navigate to. */
export function internalRefs(html: string): { attr: string; tag: string; url: string }[] {
	const refs: { attr: string; tag: string; url: string }[] = [];
	const specs: [string, string][] = [
		["a", "href"],
		["link", "href"],
		["script", "src"],
		["img", "src"],
		["source", "src"],
		["iframe", "src"],
	];
	for (const [tag, attr] of specs) {
		for (const url of attrValues(html, tag, attr)) {
			if (url.startsWith("/") && !url.startsWith("//")) {
				refs.push({ attr, tag, url });
			}
		}
	}
	return refs;
}

export interface XmlNode {
	name: string;
	attrs: Record<string, string>;
	children: XmlNode[];
	text: string;
}

/**
 * A strict, tiny XML parser: throws on mismatched tags, unquoted attributes, bare `&`, a missing
 * root or trailing junk. Good enough to prove a feed is well-formed without a dependency.
 */
export function parseXml(xml: string): XmlNode {
	let s = xml.replace(/^\uFEFF/u, "");
	s = s.replace(/^<\?xml[^>]*\?>\s*/u, "");
	const root: XmlNode = { name: "#document", attrs: {}, children: [], text: "" };
	const stack: XmlNode[] = [root];
	const tokenRe =
		/<!--[\s\S]*?-->|<!\[CDATA\[([\s\S]*?)\]\]>|<\/([^\s>]+)\s*>|<([^\s/>!?]+)([^>]*?)(\/?)>|([^<]+)/gu;
	let consumed = 0;
	for (const m of s.matchAll(tokenRe)) {
		if (m.index !== consumed) {
			throw new Error(`unparseable markup at offset ${consumed}`);
		}
		consumed = m.index + m[0].length;
		const top = stack.at(-1);
		if (!top) {
			throw new Error("stack underflow");
		}
		const cdata = m.at(1);
		const closing = m.at(2);
		const opening = m.at(3);
		const text = m.at(6);
		if (cdata !== undefined) {
			top.text += cdata;
		} else if (closing !== undefined) {
			if (top.name !== closing) {
				throw new Error(`closing </${closing}> does not match open <${top.name}>`);
			}
			stack.pop();
		} else if (opening !== undefined) {
			const attrSrc = m.at(4) ?? "";
			const node: XmlNode = {
				name: opening,
				attrs: parseAttrs(opening, attrSrc),
				children: [],
				text: "",
			};
			top.children.push(node);
			if (m.at(5) !== "/") {
				stack.push(node);
			}
		} else if (text !== undefined) {
			if (/&(?!(?:amp|lt|gt|quot|apos|#\d+|#x[0-9a-f]+);)/iu.test(text)) {
				throw new Error(`unescaped ampersand in text: ${text.slice(0, 80)}`);
			}
			top.text += decodeEntities(text);
		}
	}
	if (consumed !== s.length) {
		throw new Error(`trailing junk at offset ${consumed}`);
	}
	if (stack.length !== 1) {
		throw new Error(`unclosed element <${stack.at(-1)?.name}>`);
	}
	if (root.children.length !== 1) {
		throw new Error(`expected exactly one root element, got ${root.children.length}`);
	}
	return root.children[0];
}

function parseAttrs(tag: string, attrSrc: string): Record<string, string> {
	const attrs: Record<string, string> = {};
	let consumed = 0;
	for (const a of attrSrc.matchAll(/\s+([^\s=]+)="([^"]*)"|\s+([^\s=]+)='([^']*)'|(\s*)$/gu)) {
		if (a.index !== consumed) {
			throw new Error(`bad attribute syntax in <${tag}${attrSrc}>`);
		}
		consumed = a.index + a[0].length;
		const dq = a.at(1);
		const sq = a.at(3);
		if (dq !== undefined) {
			attrs[dq] = decodeEntities(a.at(2) ?? "");
		} else if (sq !== undefined) {
			attrs[sq] = decodeEntities(a.at(4) ?? "");
		}
	}
	if (consumed !== attrSrc.length) {
		throw new Error(`bad attribute syntax in <${tag}${attrSrc}>`);
	}
	return attrs;
}

export const child = (node: XmlNode, name: string): XmlNode | undefined =>
	node.children.find((c) => c.name === name);

export const childText = (node: XmlNode, name: string): string =>
	child(node, name)?.text.trim() ?? "";

export const children = (node: XmlNode, name: string): XmlNode[] =>
	node.children.filter((c) => c.name === name);
