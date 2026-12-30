import { describe, expect, it } from "vite-plus/test";

import Callout from "../../src/components/Callout.astro";
import { TONES, type Tone } from "../../src/inkstone/html";
import { normalise, render, renderDom } from "./support/render";

const LABELS: Record<Tone, string> = {
	note: "Note",
	info: "Good to know",
	summary: "In short",
	todo: "To do",
	tip: "Tip",
	success: "Done",
	important: "Important",
	example: "Example",
	question: "Question",
	warning: "Warning",
	danger: "Danger",
};

const show = (props: { tone: Tone; sign?: string; title?: string }, text = "<p>text</p>") =>
	renderDom(Callout, { props, slots: { default: text } });

describe("callout", () => {
	it.each(TONES)("%s: class, default label and icon", async (tone) => {
		const { root } = await show({ tone });
		expect(root.children).toHaveLength(1);
		expect([...(root.querySelector("aside")?.classList ?? [])]).toContain(`callout--${tone}`);
		expect(root.querySelector(".callout-label")?.textContent).toBe(LABELS[tone]);
		const icon = root.querySelector(".callout-icon");
		expect(icon?.querySelector("path")?.getAttribute("d")).toMatch(/^M[\d.]/u);
		expect(icon?.getAttribute("aria-hidden")).toBe("true");
	});

	it("has an icon of its own for every tone, so that colour is not all there is", async () => {
		const icons = await Promise.all(
			TONES.map(async (tone) => {
				const { root } = await show({ tone });
				return root.querySelector("path")?.getAttribute("d");
			}),
		);
		expect(new Set(icons).size).toBe(TONES.length);
	});

	it("has a shape of its own for every tone, too", async () => {
		const looks = await Promise.all(
			TONES.map(async (tone) => {
				const { root } = await show({ tone });
				const { className = "" } = root.querySelector("aside") ?? {};
				return className.replace(`callout--${tone}`, "");
			}),
		);
		expect(new Set(looks).size).toBe(TONES.length);
	});

	it("has the writer's title and sign in place of its own", async () => {
		const { root } = await show({ tone: "warning", title: "Heads up", sign: "🐈" });
		expect(root.querySelector(".callout-label")?.textContent).toBe("Heads up");
		expect(root.querySelector(".callout-icon")?.textContent.trim()).toBe("🐈");
		expect(root.querySelector("svg")).toBeNull();
	});

	it("says nothing over a sign of the writer's without a title", async () => {
		const { root } = await show({ tone: "note", sign: "🐈" });
		expect(root.querySelector(".callout-label")).toBeNull();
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
