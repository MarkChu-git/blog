import { describe, expect, it } from "vite-plus/test";

import { blockComponents } from "../../plugins/blog-blocks/src/astro/index";
import Prose from "../../src/components/Prose.astro";
import {
	allEntries,
	collectionOf,
	portableTextOf,
	type PortableTextNode,
} from "../schema/support/seed";
import { normalise, render, renderDom } from "./support/render";

let counter = 0;
const key = () => `k${(counter += 1)}`;

const span = (text: string, marks: string[] = []) => ({
	_type: "span",
	_key: key(),
	text,
	marks,
});

function block(
	children: ReturnType<typeof span>[],
	style = "normal",
	extra: Record<string, unknown> = {},
) {
	return { _type: "block", _key: key(), style, markDefs: [], children, ...extra };
}

type Value = Parameters<typeof render>[1] extends infer O ? O : never;
const props = (value: unknown): NonNullable<Value> => ({ props: { value } });

const linkValue = (href: string) => [
	{
		...block([span("click", ["l1"])]),
		markDefs: [{ _key: "l1", _type: "link", href }],
	},
];

const codeValue = (code: string, language = "ts", filename?: string) => [
	{ _type: "code", _key: key(), code, language, filename },
];

describe("prose wrapper", () => {
	it("wraps everything in the .prose typography container", async () => {
		const { root } = await renderDom(Prose, props([block([span("Hello")])]));
		expect(root.querySelectorAll(".prose")).toHaveLength(1);
		expect(root.querySelector(".prose > p")?.textContent).toBe("Hello");
	});

	it.each([[null], [undefined], [[]]])("renders an empty container for %j", async (value) => {
		const { root } = await renderDom(Prose, props(value));
		expect(root.querySelector(".prose")?.children).toHaveLength(0);
	});

	it("does not mutate the Portable Text value it is given", async () => {
		const value = [block([span("a")]), block([span("b")], "blockquote")];
		const before = JSON.stringify(value);
		await render(Prose, props(value));
		expect(JSON.stringify(value)).toBe(before);
	});
});

describe("prose text blocks", () => {
	it.each([
		["h2", "H2"],
		["h3", "H3"],
		["h4", "H4"],
	])("renders the %s style as a heading element", async (style, tag) => {
		const { root } = await renderDom(Prose, props([block([span("Title")], style)]));
		expect(root.querySelector(tag)?.textContent).toBe("Title");
	});

	it("renders inline marks as semantic elements", async () => {
		const value = [
			block([
				span("plain "),
				span("bold", ["strong"]),
				span(" "),
				span("it", ["em"]),
				span("c", ["code"]),
			]),
		];
		const { root } = await renderDom(Prose, props(value));
		expect(root.querySelector("strong")?.textContent).toBe("bold");
		expect(root.querySelector("em")?.textContent).toBe("it");
		expect(root.querySelector("code")?.textContent).toBe("c");
	});

	it("renders consecutive bullet items as one list", async () => {
		const value = [
			block([span("one")], "normal", { listItem: "bullet", level: 1 }),
			block([span("two")], "normal", { listItem: "bullet", level: 1 }),
			block([span("three")], "normal", { listItem: "number", level: 1 }),
		];
		const { root } = await renderDom(Prose, props(value));
		expect(root.querySelectorAll("ul > li")).toHaveLength(2);
		expect(root.querySelectorAll("ol > li")).toHaveLength(1);
	});

	it("merges consecutive blockquote blocks into a single quote", async () => {
		const value = [block([span("first")], "blockquote"), block([span("second")], "blockquote")];
		const { root } = await renderDom(Prose, props(value));
		expect(root.querySelectorAll("blockquote")).toHaveLength(1);
		expect(root.querySelectorAll("blockquote p")).toHaveLength(2);
	});

	it("escapes angle brackets and ampersands in text", async () => {
		const { root, html } = await renderDom(
			Prose,
			props([block([span("<script>alert(1)</script> & <b>x</b>")])]),
		);
		expect(root.querySelector("script, b")).toBeNull();
		expect(root.querySelector("p")?.textContent).toBe("<script>alert(1)</script> & <b>x</b>");
		expect(html).not.toContain("<script>");
	});
});

describe("prose links", () => {
	it.each(["https://example.com/a?b=c", "/posts/hello", "#section", "mailto:a@example.com"])(
		"keeps the safe href %s",
		async (href) => {
			const { root } = await renderDom(Prose, props(linkValue(href)));
			expect(root.querySelector("a")?.getAttribute("href")).toBe(href);
		},
	);

	it.each([
		"javascript:alert(1)",
		"JAVASCRIPT:alert(1)",
		"data:text/html;base64,PHNjcmlwdD4=",
		"vbscript:x",
		"//evil.example",
	])("neutralises the unsafe href %s", async (href) => {
		const { root } = await renderDom(Prose, props(linkValue(href)));
		expect(root.querySelector("a")?.getAttribute("href")).toBe("#");
	});
});

describe("prose plugin blocks", () => {
	it("registers exactly the block types the editor can insert", () => {
		expect(Object.keys(blockComponents).toSorted()).toStrictEqual([
			"button",
			"callout",
			"linkcard",
			"youtube",
		]);
	});

	it("renders a callout block through the merged plugin component", async () => {
		const value = [
			{ _type: "callout", _key: key(), variant: "warning", title: "Careful", body: "Sharp" },
		];
		const { root } = await renderDom(Prose, props(value));
		expect(root.querySelector("aside.callout--warning .callout-label")?.textContent).toBe(
			"Careful",
		);
		expect(root.querySelector("aside .callout-body")?.textContent).toBe("Sharp");
	});

	it("renders a youtube block through the merged plugin component", async () => {
		const value = [{ _type: "youtube", _key: key(), id: "https://youtu.be/dQw4w9WgXcQ" }];
		const { root } = await renderDom(Prose, props(value));
		expect(root.querySelector("iframe")?.getAttribute("src")).toBe(
			"https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ",
		);
	});

	it("renders a button block through the merged plugin component", async () => {
		const value = [{ _type: "button", _key: key(), label: "Go", url: "https://example.com" }];
		const { root } = await renderDom(Prose, props(value));
		expect(root.querySelector("p.button-block a")?.getAttribute("href")).toBe(
			"https://example.com",
		);
	});

	it("does not fail the whole article when one block type is unknown", async () => {
		const value = [
			block([span("before")]),
			{ _type: "mystery", _key: key() },
			block([span("after")]),
		];
		const { root } = await renderDom(Prose, props(value));
		const paragraphs = [...root.querySelectorAll("p")].map((p) => p.textContent);
		expect(paragraphs).toStrictEqual(["before", "after"]);
		expect(root.querySelector("[data-portabletext-unknown]")?.getAttribute("style")).toBe(
			"display:none",
		);
	});
});

describe("prose code blocks", () => {
	it("routes code blocks through the Shiki CodeBlock override", async () => {
		const { root } = await renderDom(Prose, props(codeValue("const a = 1;")));
		expect(root.querySelector(".prose > .code-block pre.shiki")).not.toBeNull();
	});

	it("carries the language and filename into the header", async () => {
		const { root } = await renderDom(Prose, props(codeValue("x", "bash", "run.sh")));
		expect(root.querySelector(".code-filename")?.textContent).toBe("run.sh");
		expect(root.querySelector(".code-logo")).not.toBeNull();
	});

	it("never lets code content break out into markup", async () => {
		const { root } = await renderDom(
			Prose,
			props(codeValue("</pre><script>alert(1)</script>", "html")),
		);
		expect(root.querySelector("script")).toBeNull();
	});
});

describe("prose renders every seeded entry", () => {
	const entries = allEntries().flatMap(({ collection, entry }) => {
		const nodes = portableTextOf(entry, collectionOf(collection));
		return nodes.length > 0 ? [{ id: `${collection}/${entry.slug ?? entry.id}`, nodes }] : [];
	});

	it("has content to render", () => {
		expect(entries.length).toBeGreaterThanOrEqual(10);
	});

	it.each(entries.map((e) => [e.id, e.nodes] as const))("%s", async (_id, nodes) => {
		const { root, html } = await renderDom(Prose, props(nodes));
		const count = (type: string) => nodes.filter((n: PortableTextNode) => n._type === type).length;
		const headings = nodes.filter(
			(n) => n._type === "block" && ["h2", "h3", "h4"].includes(String(n.style)),
		).length;

		expect(root.querySelectorAll("h2, h3, h4")).toHaveLength(headings);
		expect(root.querySelectorAll(".code-block")).toHaveLength(count("code"));
		expect(root.querySelectorAll("aside.callout")).toHaveLength(count("callout"));
		expect(root.querySelector("[data-portabletext-unknown]")).toBeNull();
		expect(root.querySelector("script")).toBeNull();
		expect(normalise(html).length).toBeGreaterThan(0);
	});
});
