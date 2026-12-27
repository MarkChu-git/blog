import { describe, expect, it } from "vite-plus/test";

import LinkFace from "../../src/components/LinkFace.astro";
import type { LinkData } from "../../src/link/types";
import { renderDom } from "./support/render";

const url = "https://www.example.com/a";
const found: LinkData = { url, kind: "page", site: "Example", title: "A <b>title</b>" };

async function show(link: Partial<LinkData>) {
	const { root } = await renderDom(LinkFace, { props: { link: { ...found, ...link } } });
	return root;
}
const player = { src: "https://player.example.com/1?parent={host}", height: 175 };

describe("a link to another site", () => {
	it("is one link for a page, with the title as text", async () => {
		const root = await show({ text: "About it" });
		const links = [...root.querySelectorAll("a")];
		expect(links).toHaveLength(1);
		expect(links[0]?.getAttribute("href")).toBe(url);
		expect(links[0]?.getAttribute("rel")).toContain("noopener");
		expect(root.querySelector(".embed-title")?.textContent).toBe("A <b>title</b>");
		expect(root.querySelector("iframe, details")).toBeNull();
	});

	it("keeps a player closed, lazy and in a sandbox until it is asked for", async () => {
		const root = await show({ kind: "sound", author: "Somebody", player });
		expect(root.querySelector("details")?.hasAttribute("open")).toBe(false);
		const frame = root.querySelector("details > iframe");
		expect(frame?.getAttribute("loading")).toBe("lazy");
		expect(frame?.getAttribute("sandbox")).not.toContain("allow-top-navigation");
		expect(frame?.getAttribute("title")).toContain("Example");
		expect(frame?.getAttribute("src")).not.toContain("{host}");
		expect(root.querySelector("summary")?.textContent).toMatch(
			/Play\s+A <b>title<\/b>\s*Somebody/u,
		);
		expect(root.querySelector(".embed-out")?.getAttribute("aria-label")).toBe("Open in Example");
	});

	it("is a stage with a picture and one line without", async () => {
		const video = {
			kind: "video",
			player: { src: "https://player.example.com/1", ratio: 0.5625 },
		} as const;
		const plain = await show(video);
		expect(plain.querySelector("figure")?.className).toContain("embed-row");
		const stage = await show({ ...video, cover: "/media/a.jpg" });
		expect(stage.querySelector("figure")?.className).toMatch(/embed-stage embed-tall/u);
		expect(stage.querySelector("figcaption")?.textContent).toContain("A <b>title</b>");
	});

	it("shows a picture of Inkstone, and asks no other site for one", async () => {
		const own = await show({ cover: "https://ink.test/media/a.jpg" });
		expect(own.querySelector("img")?.getAttribute("src")).toMatch(/\S/u);
		const other = await show({ cover: "https://elsewhere.test/a.jpg" });
		expect(other.querySelector("img")).toBeNull();
	});

	it("is a card for a song that cannot be played here", async () => {
		const root = await show({ kind: "sound", player: undefined });
		expect(root.querySelector("figure")?.className).toBe("embed embed-page");
	});

	it("plays a file with the browser's own player", async () => {
		const file = { src: "https://example.com/a.mp3", file: true };
		const root = await show({ kind: "sound", player: file });
		expect(root.querySelector("iframe")).toBeNull();
		expect(root.querySelector("audio")?.getAttribute("preload")).toBe("none");
	});

	it("quotes a post, and says who, and where it is from", async () => {
		const root = await show({ kind: "post", author: "Somebody", text: "Hello" });
		expect(root.querySelector("blockquote")?.textContent).toBe("Hello");
		expect(root.querySelector("blockquote")?.getAttribute("cite")).toBe(url);
		expect(root.querySelector("figcaption")?.textContent).toMatch(/Somebody\s*Example/u);
	});
});
