import { describe, expect, it } from "vite-plus/test";

import LinkCard from "../../plugins/blog-blocks/src/astro/LinkCard.astro";
import type { LinkBlock, LinkData } from "../../plugins/blog-blocks/src/link/types";
import { renderDom } from "./support/render";

const id = "https://www.example.com/a";
const found: LinkData = {
	from: id,
	url: id,
	kind: "page",
	site: "Example",
	title: "A <b>title</b>",
};

async function show(link: Partial<LinkData>, block: Partial<LinkBlock> = {}) {
	const node: LinkBlock = { _type: "linkcard", id, link: { ...found, ...link }, ...block };
	const { root } = await renderDom(LinkCard, { props: { node } });
	return root;
}
const player = { src: "https://player.example.com/1?parent={host}", height: 175 };

describe("linkCard", () => {
	it("is one link for a page, with the title as text", async () => {
		const root = await show({ text: "About it" });
		const links = [...root.querySelectorAll("a")];
		expect(links).toHaveLength(1);
		expect(links[0]?.getAttribute("href")).toBe(id);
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
		const cover = { src: "/media/a.jpg", width: 1280, height: 720 };
		const stage = await show({ ...video, cover });
		expect(stage.querySelector("figure")?.className).toMatch(/embed-stage embed-tall/u);
		expect(stage.querySelector("figcaption")?.textContent).toContain("A <b>title</b>");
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

	it("quotes a post, and says where and when", async () => {
		const root = await show({
			kind: "post",
			author: "Somebody",
			text: "Hello",
			date: "2006-03-21T00:00:00.000Z",
		});
		expect(root.querySelector("blockquote")?.textContent).toBe("Hello");
		expect(root.querySelector("blockquote")?.getAttribute("cite")).toBe(id);
		expect(root.querySelector("figcaption")?.textContent).toMatch(
			/Somebody\s*.*Mar 21, 2006\s*on Example/u,
		);
	});

	it("shows the address when nothing was found, and nothing for what is no address", async () => {
		const root = await show({}, { link: undefined });
		expect(root.querySelector(".embed-title")?.textContent).toBe("example.com/a");
		const empty = await show({}, { id: "javascript:alert(1)", link: undefined });
		expect(empty.querySelector("*")).toBeNull();
	});
});
