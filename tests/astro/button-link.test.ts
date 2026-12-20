import { describe, expect, it } from "vite-plus/test";

import ButtonLink from "../../plugins/blog-blocks/src/astro/ButtonLink.astro";
import { normalise, render, renderDom } from "./support/render";

interface ButtonNode {
	_type: "button";
	label?: string;
	url?: string;
	variant?: "primary" | "outline";
}

const node = (overrides: Partial<ButtonNode> = {}): { node: ButtonNode } => ({
	node: { _type: "button", ...overrides },
});

async function link(overrides: Partial<ButtonNode>) {
	const { root } = await renderDom(ButtonLink, { props: node(overrides) });
	return root.querySelector("a");
}

describe("buttonLink variants", () => {
	it("defaults to the primary variant", async () => {
		const a = await link({ url: "https://example.com", label: "Go" });
		expect(a?.className).toBe("button-link button-link--primary");
	});

	it.each(["primary", "outline"] as const)("applies the %s variant class", async (variant) => {
		const a = await link({ url: "https://example.com", label: "Go", variant });
		expect(a?.className).toBe(`button-link button-link--${variant}`);
	});

	it("wraps the anchor in a button-block paragraph", async () => {
		const { root } = await renderDom(ButtonLink, {
			props: node({ url: "https://example.com", label: "Go" }),
		});
		expect(root.querySelector("p.button-block > a.button-link")).not.toBeNull();
	});
});

describe("buttonLink target and rel", () => {
	it.each(["https://example.com/path?x=1#frag", "http://example.com", "HTTPS://EXAMPLE.COM"])(
		"opens external URL %s in a new tab without leaking the opener",
		async (url) => {
			const a = await link({ url, label: "Go" });
			expect(a?.getAttribute("href")).toBe(url);
			expect(a?.getAttribute("target")).toBe("_blank");
			expect(a?.getAttribute("rel")).toBe("noopener noreferrer");
		},
	);

	it.each(["/posts", "/posts/hello#section", "#top", "mailto:me@example.com", "tel:+15551234567"])(
		"keeps %s in the same tab",
		async (url) => {
			const a = await link({ url, label: "Go" });
			expect(a?.getAttribute("href")).toBe(url);
			expect(a?.getAttributeNames()).not.toContain("target");
			expect(a?.getAttributeNames()).not.toContain("rel");
		},
	);
});

describe("buttonLink unsafe or unusable URLs", () => {
	it.each([
		["javascript scheme", "javascript:alert(1)"],
		["mixed-case javascript scheme", "JaVaScRiPt:alert(1)"],
		["javascript with an embedded newline", "java\nscript:alert(1)"],
		["javascript with a leading space", " javascript:alert(1)"],
		["data URL", "data:text/html,<script>alert(1)</script>"],
		["vbscript scheme", "vbscript:msgbox(1)"],
		["file URL", "file:///etc/passwd"],
		["protocol-relative URL", "//evil.example/phish"],
		["backslash host trick", String.raw`/\evil.example`],
		["bare relative path", "contact.html"],
		["bare domain", "example.com"],
		["empty string", ""],
		["whitespace", "   "],
	])("renders no button for a %s", async (_name, url) => {
		const { html } = await renderDom(ButtonLink, { props: node({ url, label: "Go" }) });
		expect(html.trim()).toBe("");
	});

	it("renders no button when the url is missing", async () => {
		const { html } = await renderDom(ButtonLink, { props: node({ label: "Go" }) });
		expect(html.trim()).toBe("");
	});
});

describe("buttonLink label", () => {
	it("shows the label as the link text", async () => {
		const a = await link({ url: "https://example.com", label: "Read more" });
		expect(a?.textContent).toBe("Read more");
	});

	it.each([[undefined], [""]])("falls back to the URL when the label is %j", async (label) => {
		const a = await link({ url: "/posts", label });
		expect(a?.textContent).toBe("/posts");
	});

	it("escapes markup in the label", async () => {
		const label = "<img src=x onerror=alert(1)>";
		const { root } = await renderDom(ButtonLink, {
			props: node({ url: "https://example.com", label }),
		});
		expect(root.querySelector("img")).toBeNull();
		expect(root.querySelector("a")?.textContent).toBe(label);
	});

	it("keeps a quote in the URL inside the href attribute", async () => {
		const url = `https://example.com/?q="onmouseover="alert(1)`;
		const a = await link({ url, label: "Go" });
		expect(a?.getAttribute("onmouseover")).toBeNull();
		expect(a?.getAttribute("href")).toBe(url);
	});

	it("preserves unicode in the label", async () => {
		const a = await link({ url: "/about", label: "了解更多 →" });
		expect(a?.textContent).toBe("了解更多 →");
	});
});

describe("buttonLink markup snapshots", () => {
	it("external outline button", async () => {
		const html = await render(ButtonLink, {
			props: node({ url: "https://example.com", label: "Visit", variant: "outline" }),
		});
		expect(normalise(html)).toMatchSnapshot();
	});

	it("internal primary button", async () => {
		const html = await render(ButtonLink, { props: node({ url: "/posts", label: "Read" }) });
		expect(normalise(html)).toMatchSnapshot();
	});
});
