import { describe, expect, it } from "vite-plus/test";

import ButtonLink from "../../src/components/ButtonLink.astro";
import { normalise, render, renderDom } from "./support/render";

async function link(href: string, label = "Go") {
	const { root } = await renderDom(ButtonLink, { props: { href, label } });
	return root.querySelector("p.button-block > a.button-link");
}

describe("buttonLink", () => {
	it.each(["https://example.com/path?x=1#frag", "http://example.com", "HTTPS://EXAMPLE.COM"])(
		"opens %s in a new tab without leaking the opener",
		async (url) => {
			const a = await link(url);
			expect(a?.getAttribute("href")).toBe(url);
			expect(a?.getAttribute("target")).toBe("_blank");
			expect(a?.getAttribute("rel")).toBe("noopener noreferrer");
		},
	);

	it.each(["/posts", "/posts/hello#section", "#top", "mailto:me@example.com", "tel:+15551234567"])(
		"keeps %s in the same tab",
		async (url) => {
			const a = await link(url);
			expect(a?.getAttribute("href")).toBe(url);
			expect(a?.getAttributeNames()).not.toContain("target");
			expect(a?.getAttributeNames()).not.toContain("rel");
		},
	);

	it("shows its words as text, whatever they are", async () => {
		const label = "了解更多 <img src=x onerror=alert(1)> →";
		const a = await link("https://example.com", label);
		expect(a?.querySelector("img")).toBeNull();
		expect(a?.textContent.trim()).toBe(label);
	});

	it("keeps a quote in the address inside of it", async () => {
		const url = `https://example.com/?q="onmouseover="alert(1)`;
		const a = await link(url);
		expect(a?.getAttribute("onmouseover")).toBeNull();
		expect(a?.getAttribute("href")).toBe(url);
	});

	it.each(["https://example.com", "/posts"])("markup of %s", async (href) => {
		const html = await render(ButtonLink, { props: { href, label: "Read" } });
		expect(normalise(html)).toMatchSnapshot();
	});
});
