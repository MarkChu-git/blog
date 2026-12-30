import { escapeText } from "entities";
import * as fc from "fast-check";
import { describe, expect, it } from "vite-plus/test";

import ButtonLink from "../../src/components/ButtonLink.astro";
import Callout from "../../src/components/Callout.astro";
import CodeBlock from "../../src/components/CodeBlock.astro";
import Prose from "../../src/components/Prose.astro";
import { knownSite } from "../../src/link/sites";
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
	it("keeps an arbitrary title and sign as text, in a fixed set of elements", async () => {
		await fc.assert(
			fc.property(hostile, hostile, async (title, sign) => {
				const { root } = await renderDom(Callout, { props: { tone: "note", title, sign } });
				const tags = new Set([...root.querySelectorAll("*")].map((el) => el.tagName));
				expect([...tags].every((tag) => SAFE_TAGS.has(tag))).toBe(true);
				expect(root.querySelector(".callout-label")?.textContent ?? "").toBe(title);
			}),
			RUN,
		);
	});
});

describe("buttonLink fuzz", () => {
	it("keeps its address and its words as they are, in one link", async () => {
		await fc.assert(
			fc.property(fc.oneof(hostile, fc.webUrl()), hostile, async (href, label) => {
				const { root } = await renderDom(ButtonLink, { props: { href, label } });
				expect(root.querySelectorAll("*")).toHaveLength(2);
				const anchor = root.querySelector("a");
				expect(anchor?.getAttribute("href")).toBe(href);
				expect(anchor?.textContent.trim()).toBe(label.trim());
				const isExternal = /^https?:/iu.test(href);
				expect(anchor?.getAttribute("rel")).toBe(isExternal ? "noopener noreferrer" : null);
			}),
			RUN,
		);
	});
});

describe("youTube fuzz", () => {
	it("recovers the same film from every supported address", () => {
		const shapes: ((id: string) => string)[] = [
			(id) => `https://www.youtube.com/watch?v=${id}`,
			(id) => `https://www.youtube.com/watch?feature=share&v=${id}&t=9s`,
			(id) => `https://youtu.be/${id}?si=abc`,
			(id) => `https://www.youtube.com/embed/${id}`,
			(id) => `https://www.youtube.com/shorts/${id}`,
			(id) => `https://www.youtube.com/live/${id}`,
		];
		void fc.assert(
			fc.property(fc.stringMatching(/^[\w-]{11}$/u), fc.constantFrom(...shapes), (id, shape) => {
				const { origin, pathname } = new URL(
					knownSite(new URL(shape(id))).player?.src ?? "about:blank",
				);
				expect(origin + pathname).toBe(`https://www.youtube-nocookie.com/embed/${id}`);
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
						props: { code, language },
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
	it("leaves what is written as text as text, wherever it stands", async () => {
		const block = fc.record({
			tag: fc.constantFrom("p", "h2", "h3", "blockquote", "li"),
			text: hostile,
		});
		await fc.assert(
			fc.property(fc.array(block, { minLength: 1, maxLength: 6 }), async (blocks) => {
				const html = blocks
					.map(({ tag, text: said }) => `<${tag}>${escapeText(said)}</${tag}>`)
					.join("");
				const { root } = await renderDom(Prose, { props: { text: html } });
				const shown = [...(root.querySelector(".prose")?.children ?? [])];
				expect(shown.map((el) => el.textContent)).toStrictEqual(blocks.map((b) => b.text));
				expect(root.querySelector("script, img, svg, iframe")).toBeNull();
			}),
			{ ...RUN, numRuns: 80 },
		);
	});
});
