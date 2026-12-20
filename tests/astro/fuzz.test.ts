import { isSafeHref } from "emdash";
import * as fc from "fast-check";
import { describe, expect, it } from "vite-plus/test";

import ButtonLink from "../../plugins/blog-blocks/src/astro/ButtonLink.astro";
import Callout from "../../plugins/blog-blocks/src/astro/Callout.astro";
import YouTube from "../../plugins/blog-blocks/src/astro/YouTube.astro";
import CodeBlock from "../../src/components/CodeBlock.astro";
import Prose from "../../src/components/Prose.astro";
import { renderDom } from "./support/render";

/**
 * Property tests: arbitrary author input must never escape its element. A fixed seed keeps CI runs
 * reproducible; change it (or drop it) locally to explore. HTML parsing rewrites CR and drops NUL
 * before any markup is built, so those two characters are removed from generated text.
 */
const RUN = { numRuns: 120, seed: 20_260_101 };

const text = fc.string({ unit: "binary" }).map((s) => s.replaceAll(/[\0\r]/gu, ""));
const markupish = fc
	.array(
		fc.constantFrom("<", ">", "&", '"', "'", "`", "</", "<script>", "javascript:", "=", "\\", "/"),
		{ maxLength: 8 },
	)
	.map((parts) => parts.join(""));
const hostile = fc.oneof(
	text,
	markupish,
	fc.tuple(text, markupish, text).map((t) => t.join("")),
);

const SAFE_TAGS = new Set(["ASIDE", "SPAN", "P", "DIV"]);

describe("callout fuzz", () => {
	it("keeps arbitrary title and body as text, in a fixed set of elements", async () => {
		await fc.assert(
			fc.property(hostile, hostile, async (title, body) => {
				const { root } = await renderDom(Callout, {
					props: { node: { _type: "callout", variant: "note", title, body } },
				});
				const tags = new Set([...root.querySelectorAll("*")].map((el) => el.tagName));
				expect([...tags].every((tag) => SAFE_TAGS.has(tag))).toBe(true);
				expect(root.querySelector(".callout-label")?.textContent).toBe(
					title === "" ? "Note" : title,
				);
				expect(root.querySelector(".callout-body")?.textContent ?? "").toBe(body);
			}),
			RUN,
		);
	});

	it("never lets a hostile variant add attributes to the aside", async () => {
		await fc.assert(
			fc.property(hostile, async (variant) => {
				const { root } = await renderDom(Callout, {
					props: { node: { _type: "callout", variant: variant as "note", body: "x" } },
				});
				const aside = root.querySelector("aside");
				const names = (aside?.getAttributeNames() ?? []).filter(
					(n) => !n.startsWith("data-astro-cid"),
				);
				expect(names.join(",")).toBe("class");
				expect(root.querySelectorAll("aside")).toHaveLength(1);
			}),
			RUN,
		);
	});
});

describe("buttonLink fuzz", () => {
	const urls = fc.oneof(
		hostile,
		fc.webUrl(),
		fc.webUrl().map((u) => new URL(u).pathname),
		fc.constantFrom(
			"javascript:alert(1)",
			"data:text/html,x",
			"//evil.example",
			"mailto:a@b.c",
			"tel:+1555",
		),
	);

	it("renders a link only for URLs that EmDash considers safe, and never alters them", async () => {
		await fc.assert(
			fc.property(urls, hostile, async (url, label) => {
				const { root } = await renderDom(ButtonLink, {
					props: { node: { _type: "button", url, label } },
				});
				const anchor = root.querySelector("a");
				if (!isSafeHref(url)) {
					expect(anchor).toBeNull();
					return;
				}
				expect(anchor?.getAttribute("href")).toBe(url);
				expect(anchor?.textContent).toBe(label === "" ? url : label);
				expect(root.querySelectorAll("a")).toHaveLength(1);
			}),
			RUN,
		);
	});

	it("opens a new tab with noopener exactly when the link is an http(s) URL", async () => {
		await fc.assert(
			fc.property(urls, async (url) => {
				const { root } = await renderDom(ButtonLink, {
					props: { node: { _type: "button", url, label: "x" } },
				});
				const anchor = root.querySelector("a");
				if (!anchor) {
					return;
				}
				const external = /^https?:/iu.test(url);
				expect(anchor.getAttribute("target")).toBe(external ? "_blank" : null);
				expect(anchor.getAttribute("rel")).toBe(external ? "noopener noreferrer" : null);
			}),
			RUN,
		);
	});
});

describe("youTube fuzz", () => {
	const ids = fc.stringMatching(/^[\w-]{11}$/u);

	it("only ever emits an embed address on the privacy domain with a clean id", async () => {
		await fc.assert(
			fc.property(hostile, async (input) => {
				const { root } = await renderDom(YouTube, {
					props: { node: { _type: "youtube", id: input } },
				});
				const src = root.querySelector("iframe")?.getAttribute("src");
				if (src === undefined) {
					return;
				}
				const url = new URL(String(src));
				expect(url.origin).toBe("https://www.youtube-nocookie.com");
				expect(url.search).toBe("");
				expect(url.hash).toBe("");
				expect(url.pathname).toMatch(/^\/embed\/[\w-]{6,}$/u);
			}),
			RUN,
		);
	});

	it("recovers the same id from every supported URL shape", async () => {
		const shapes: ((id: string) => string)[] = [
			(id) => id,
			(id) => `https://www.youtube.com/watch?v=${id}`,
			(id) => `https://www.youtube.com/watch?feature=share&v=${id}&t=9s`,
			(id) => `https://youtu.be/${id}?si=abc`,
			(id) => `https://www.youtube.com/embed/${id}`,
			(id) => `https://www.youtube.com/shorts/${id}`,
			(id) => `https://www.youtube.com/live/${id}`,
		];
		await fc.assert(
			fc.property(ids, fc.constantFrom(...shapes), async (id, shape) => {
				const { root } = await renderDom(YouTube, {
					props: { node: { _type: "youtube", id: shape(id) } },
				});
				expect(root.querySelector("iframe")?.getAttribute("src")).toBe(
					`https://www.youtube-nocookie.com/embed/${id}`,
				);
			}),
			RUN,
		);
	});
});

describe("codeBlock fuzz", () => {
	it("returns any source text unchanged, whatever the language", async () => {
		await fc.assert(
			fc.property(
				hostile,
				fc.constantFrom("ts", "json", "bash", "html", "css", "text", "nope"),
				async (code, language) => {
					const { root } = await renderDom(CodeBlock, {
						props: { node: { _type: "code", _key: "k", code, language } },
					});
					expect(root.querySelector("code")?.textContent).toBe(code);
					expect(root.querySelector("script")).toBeNull();
				},
			),
			{ ...RUN, numRuns: 60 },
		);
	});
});

describe("prose fuzz", () => {
	it("renders arbitrary paragraphs, headings and links without live markup", async () => {
		const block = fc.record({
			style: fc.constantFrom("normal", "h2", "h3", "h4", "blockquote"),
			text: hostile,
			href: hostile,
		});
		await fc.assert(
			fc.property(fc.array(block, { minLength: 1, maxLength: 6 }), async (blocks) => {
				const value = blocks.map((b, i) => ({
					_type: "block",
					_key: `b${i}`,
					style: b.style,
					markDefs: [{ _key: "l", _type: "link", href: b.href }],
					children: [{ _type: "span", _key: `s${i}`, text: b.text, marks: ["l"] }],
				}));
				const { root } = await renderDom(Prose, { props: { value } });
				expect(root.querySelector("script, img, svg, iframe, style")).toBeNull();
				for (const anchor of root.querySelectorAll("a")) {
					const href = anchor.getAttribute("href") ?? "";
					expect(href === "#" || isSafeHref(href), href).toBe(true);
				}
			}),
			{ ...RUN, numRuns: 80 },
		);
	});
});
