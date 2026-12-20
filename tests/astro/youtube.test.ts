import { describe, expect, it } from "vite-plus/test";

import YouTube from "../../plugins/blog-blocks/src/astro/YouTube.astro";
import { normalise, render, renderDom } from "./support/render";

const ID = "dQw4w9WgXcQ";
const EMBED_PREFIX = "https://www.youtube-nocookie.com/embed/";

const node = (id?: string, title?: string) => ({ node: { _type: "youtube" as const, id, title } });

async function iframeSrc(id: string): Promise<string | null | undefined> {
	const { root } = await renderDom(YouTube, { props: node(id) });
	return root.querySelector("iframe")?.getAttribute("src");
}

describe("youTube id extraction", () => {
	const SHAPES: [string, string][] = [
		["bare id", ID],
		["bare id with surrounding whitespace", `  ${ID}\n`],
		["watch URL", `https://www.youtube.com/watch?v=${ID}`],
		["watch URL without www", `https://youtube.com/watch?v=${ID}`],
		["mobile watch URL", `https://m.youtube.com/watch?v=${ID}`],
		["watch URL with timestamp", `https://www.youtube.com/watch?v=${ID}&t=42s`],
		["watch URL with playlist", `https://www.youtube.com/watch?v=${ID}&list=PLabc123def456`],
		["watch URL with v after other params", `https://www.youtube.com/watch?feature=share&v=${ID}`],
		["short link", `https://youtu.be/${ID}`],
		["short link with share token", `https://youtu.be/${ID}?si=abcDEF123`],
		["short link without scheme", `youtu.be/${ID}`],
		["embed URL", `https://www.youtube.com/embed/${ID}`],
		["privacy-enhanced embed URL", `https://www.youtube-nocookie.com/embed/${ID}`],
		["shorts URL", `https://www.youtube.com/shorts/${ID}`],
		["live URL", `https://www.youtube.com/live/${ID}`],
		["legacy /v/ URL", `https://www.youtube.com/v/${ID}`],
		["embed URL with query", `https://www.youtube.com/embed/${ID}?start=10&autoplay=1`],
	];

	it.each(SHAPES)("extracts the id from a %s", async (_name, input) => {
		await expect(iframeSrc(input)).resolves.toBe(`${EMBED_PREFIX}${ID}`);
	});

	it.each(["abc_DEF-123", "-_-_-_-_-_-", "a1b2c3d4e5f"])(
		"accepts the id %s containing underscores and hyphens",
		async (id) => {
			await expect(iframeSrc(id)).resolves.toBe(`${EMBED_PREFIX}${id}`);
		},
	);

	it.each([
		["a path escape", `${ID}/../../evil`],
		["an injected query string", `${ID}?autoplay=1&controls=0`],
		["a fragment", `${ID}#t=5`],
		["a foreign URL", "https://evil.example/video"],
		["the playlist page", "https://www.youtube.com/playlist?list=PLabc123def456"],
		["a channel page", "https://www.youtube.com/@somebody"],
		["a script URL", "javascript:alert(1)"],
		["a markup injection", `"><script>alert(1)</script>`],
		["an id that is too short", "abc"],
		["only whitespace", "   "],
		["an empty string", ""],
	])("renders nothing for %s", async (_name, input) => {
		const { html } = await renderDom(YouTube, { props: node(input) });
		expect(html.trim()).toBe("");
	});

	it("renders nothing when the id is missing", async () => {
		const { html } = await renderDom(YouTube, { props: node() });
		expect(html.trim()).toBe("");
	});
});

describe("youTube embed markup", () => {
	it("always points at the privacy-enhanced domain over https", async () => {
		for (const id of [ID, `https://youtu.be/${ID}`, `https://www.youtube.com/watch?v=${ID}`]) {
			const src = await iframeSrc(id);
			expect(new URL(src ?? "").origin).toBe("https://www.youtube-nocookie.com");
		}
	});

	it("lazy-loads the frame so it does not block first paint", async () => {
		const { root } = await renderDom(YouTube, { props: node(ID) });
		expect(root.querySelector("iframe")?.getAttribute("loading")).toBe("lazy");
	});

	it("allows fullscreen", async () => {
		const { root } = await renderDom(YouTube, { props: node(ID) });
		expect(root.querySelector("iframe")?.getAttributeNames()).toContain("allowfullscreen");
	});

	it("grants only the playback features an embed needs", async () => {
		const { root } = await renderDom(YouTube, { props: node(ID) });
		const allow = (root.querySelector("iframe")?.getAttribute("allow") ?? "")
			.split(";")
			.map((feature) => feature.trim())
			.filter(Boolean);
		expect(allow.toSorted()).toStrictEqual(
			[
				"accelerometer",
				"autoplay",
				"clipboard-write",
				"encrypted-media",
				"gyroscope",
				"picture-in-picture",
			].toSorted(),
		);
		expect(allow).not.toContain("camera");
		expect(allow).not.toContain("microphone");
		expect(allow).not.toContain("geolocation");
	});

	it("wraps the frame in a figure", async () => {
		const { root } = await renderDom(YouTube, { props: node(ID, "Talk") });
		expect(root.querySelector("figure.youtube-embed > iframe")).not.toBeNull();
	});

	it("gives the frame an accessible default title", async () => {
		const { root } = await renderDom(YouTube, { props: node(ID) });
		expect(root.querySelector("iframe")?.getAttribute("title")).toBe("YouTube video");
		expect(root.querySelector("figcaption")).toBeNull();
	});

	it("uses the title for both the frame and the caption", async () => {
		const { root } = await renderDom(YouTube, { props: node(ID, "Conference talk") });
		expect(root.querySelector("iframe")?.getAttribute("title")).toBe("Conference talk");
		expect(root.querySelector("figcaption")?.textContent).toBe("Conference talk");
	});

	it("escapes quotes and markup in the title", async () => {
		const title = `"><script>alert(1)</script>`;
		const { root, html } = await renderDom(YouTube, { props: node(ID, title) });
		expect(root.querySelector("script")).toBeNull();
		expect(root.querySelector("iframe")?.getAttribute("title")).toBe(title);
		expect(root.querySelector("figcaption")?.textContent).toBe(title);
		// The quote that would end the attribute is encoded; `<` is inert inside a quoted value.
		expect(html).toContain('title="&quot;>');
		expect(html).toContain("&lt;script&gt;");
	});

	it("matches the markup snapshot", async () => {
		const html = await render(YouTube, { props: node(`https://youtu.be/${ID}`, "Snapshot talk") });
		expect(normalise(html)).toMatchSnapshot();
	});
});
