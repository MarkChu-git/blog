import { describe, expect, it } from "vite-plus/test";

import Callout from "../../plugins/blog-blocks/src/astro/Callout.astro";
import { normalise, render, renderDom } from "./support/render";

type Variant = "note" | "tip" | "warning" | "danger";
interface Node {
	_type: "callout";
	variant?: Variant;
	title?: string;
	body?: string;
}

const node = (overrides: Partial<Node> = {}): { node: Node } => ({
	node: { _type: "callout", ...overrides },
});

const VARIANTS: [Variant, string, string][] = [
	["note", "Note", "i"],
	["tip", "Tip", "✓"],
	["warning", "Warning", "!"],
	["danger", "Danger", "!"],
];

describe("callout variants", () => {
	it.each(VARIANTS)("%s: class, default label and icon glyph", async (variant, label, glyph) => {
		const { root } = await renderDom(Callout, { props: node({ variant, body: "text" }) });
		const aside = root.querySelector("aside");
		expect(aside?.className).toBe(`callout callout--${variant}`);
		expect(root.querySelector(".callout-label")?.textContent).toBe(label);
		expect(root.querySelector(".callout-icon")?.textContent).toBe(glyph);
	});

	it("falls back to the note variant when none is given", async () => {
		const { root } = await renderDom(Callout, { props: node({ body: "text" }) });
		expect(root.querySelector("aside")?.className).toBe("callout callout--note");
		expect(root.querySelector(".callout-label")?.textContent).toBe("Note");
	});

	it("hides the decorative icon from assistive technology", async () => {
		const { root } = await renderDom(Callout, { props: node({ variant: "danger" }) });
		expect(root.querySelector(".callout-icon")?.getAttribute("aria-hidden")).toBe("true");
	});

	it("renders as a single complementary landmark element", async () => {
		const { root } = await renderDom(Callout, { props: node({ variant: "tip", body: "x" }) });
		expect(root.querySelectorAll("aside")).toHaveLength(1);
		expect(root.children).toHaveLength(1);
	});
});

describe("callout title and body", () => {
	it("uses the title in place of the variant label", async () => {
		const { root } = await renderDom(Callout, {
			props: node({ variant: "warning", title: "Heads up" }),
		});
		expect(root.querySelector(".callout-label")?.textContent).toBe("Heads up");
	});

	it("treats an empty title as missing", async () => {
		const { root } = await renderDom(Callout, { props: node({ variant: "tip", title: "" }) });
		expect(root.querySelector(".callout-label")?.textContent).toBe("Tip");
	});

	it("renders the body in its own paragraph", async () => {
		const { root } = await renderDom(Callout, { props: node({ body: "Plain body" }) });
		const body = root.querySelector("p.callout-body");
		expect(body?.textContent).toBe("Plain body");
	});

	it.each([[undefined], [""]])("omits the body paragraph for %j", async (body) => {
		const { root } = await renderDom(Callout, { props: node({ body }) });
		expect(root.querySelector(".callout-body")).toBeNull();
	});

	it("keeps line breaks in the body for the pre-line styling to show", async () => {
		const { root } = await renderDom(Callout, { props: node({ body: "one\ntwo\nthree" }) });
		expect(root.querySelector(".callout-body")?.textContent).toBe("one\ntwo\nthree");
	});

	it("preserves unicode, emoji and right-to-left text verbatim", async () => {
		const title = "日本語 🚀 مرحبا";
		const { root } = await renderDom(Callout, { props: node({ title, body: title }) });
		expect(root.querySelector(".callout-label")?.textContent).toBe(title);
		expect(root.querySelector(".callout-body")?.textContent).toBe(title);
	});

	it("renders a very long body without truncation", async () => {
		const body = "lorem ".repeat(5000).trim();
		const { root } = await renderDom(Callout, { props: node({ body }) });
		expect(root.querySelector(".callout-body")?.textContent).toHaveLength(body.length);
	});
});

describe("callout slot", () => {
	it("renders slotted markup in the extra container", async () => {
		const { root } = await renderDom(Callout, {
			props: node({ body: "body" }),
			slots: { default: "<p>first</p><p>second</p>" },
		});
		const extra = root.querySelector(".callout-extra");
		expect(extra?.querySelectorAll("p")).toHaveLength(2);
		expect(extra?.textContent).toBe("firstsecond");
	});

	it("leaves the extra container empty so CSS can hide it", async () => {
		const { root } = await renderDom(Callout, { props: node({ body: "body" }) });
		expect(root.querySelector(".callout-extra")?.innerHTML).toBe("");
	});

	it("places slotted content after the body", async () => {
		const { html } = await renderDom(Callout, {
			props: node({ body: "BODY" }),
			slots: { default: "SLOT" },
		});
		expect(html.indexOf("BODY")).toBeLessThan(html.indexOf("SLOT"));
	});
});

describe("callout escaping of attacker-controlled strings", () => {
	const PAYLOADS = [
		"<script>alert(1)</script>",
		'"><img src=x onerror=alert(1)>',
		"<svg/onload=alert(1)>",
		"</aside><script>alert(1)</script>",
		"'; DROP TABLE posts; --",
		"&lt;already&gt; & <b>bold</b>",
	];

	it.each(PAYLOADS)("title %j never becomes markup", async (payload) => {
		const { root, html } = await renderDom(Callout, { props: node({ title: payload }) });
		expect(root.querySelector("script, img, svg, b")).toBeNull();
		expect(root.querySelector(".callout-label")?.textContent).toBe(payload);
		expect(html).not.toContain("<script>");
	});

	it.each(PAYLOADS)("body %j never becomes markup", async (payload) => {
		const { root } = await renderDom(Callout, { props: node({ body: payload }) });
		expect(root.querySelector("script, img, svg, b")).toBeNull();
		expect(root.querySelector(".callout-body")?.textContent).toBe(payload);
	});

	it("keeps a hostile variant inside the class attribute", async () => {
		const variant = 'x" onclick="alert(1)' as Variant;
		const { root } = await renderDom(Callout, { props: node({ variant, body: "b" }) });
		const aside = root.querySelector("aside");
		expect(aside?.getAttribute("onclick")).toBeNull();
		expect(aside?.getAttribute("class")).toBe(`callout callout--${variant}`);
	});

	it("renders an unknown variant without a label or glyph rather than throwing", async () => {
		const { root } = await renderDom(Callout, {
			props: node({ variant: "bogus" as Variant, body: "b" }),
		});
		expect(root.querySelector(".callout-label")?.textContent).toBe("");
		expect(root.querySelector(".callout-icon")?.textContent).toBe("");
	});
});

describe("callout markup snapshots", () => {
	it.each(VARIANTS)("%s with title, body and slot", async (variant) => {
		const html = await render(Callout, {
			props: node({ variant, title: "Title", body: "Body" }),
			slots: { default: "<p>More</p>" },
		});
		expect(normalise(html)).toMatchSnapshot();
	});
});
