import { describe, expect, it } from "vite-plus/test";

import Callout from "../../src/components/Callout.astro";
import type { Tone } from "../../src/inkstone/html";
import { normalise, render, renderDom } from "./support/render";

const TONES: [Tone, string, string][] = [
	["note", "Note", "i"],
	["tip", "Tip", "✓"],
	["warning", "Warning", "!"],
	["danger", "Danger", "!"],
];

const show = (props: { tone: Tone; sign?: string; title?: string }, text = "<p>text</p>") =>
	renderDom(Callout, { props, slots: { default: text } });

describe("callout", () => {
	it.each(TONES)("%s: class, default label and icon", async (tone, label, glyph) => {
		const { root } = await show({ tone });
		expect(root.children).toHaveLength(1);
		expect(root.querySelector("aside")?.className).toBe(`callout callout--${tone}`);
		expect(root.querySelector(".callout-label")?.textContent).toBe(label);
		const icon = root.querySelector(".callout-icon");
		expect(icon?.textContent.trim()).toBe(glyph);
		expect(icon?.getAttribute("aria-hidden")).toBe("true");
	});

	it("has the writer's title and sign in place of its own", async () => {
		const { root } = await show({ tone: "warning", title: "Heads up", sign: "🐈" });
		expect(root.querySelector(".callout-label")?.textContent).toBe("Heads up");
		expect(root.querySelector(".callout-sign")?.textContent.trim()).toBe("🐈");
	});

	it("holds whatever is in it", async () => {
		const { root } = await show({ tone: "tip" }, "<p>first</p><ul><li>second</li></ul>");
		expect(root.querySelector(".callout-body > p + ul > li")?.textContent).toBe("second");
	});

	it.each(["<script>alert(1)</script>", '"><img src=x onerror=alert(1)>', "&lt;a&gt; <b>b</b>"])(
		"the title %j never becomes markup",
		async (title) => {
			const { root } = await show({ tone: "note", title, sign: title });
			expect(root.querySelector("script, img, b")).toBeNull();
			expect(root.querySelector(".callout-label")?.textContent).toBe(title);
		},
	);

	it.each(TONES)("markup of %s", async (tone) => {
		const html = await render(Callout, {
			props: { tone, title: "Title" },
			slots: { default: "<p>Body</p>" },
		});
		expect(normalise(html)).toMatchSnapshot();
	});
});
