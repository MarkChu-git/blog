import { afterEach, describe, expect, it, vi } from "vite-plus/test";

import LinkFace from "../../src/components/LinkFace.astro";
import { player as frames } from "../../src/components/looks/link";
import { x } from "../../src/components/looks/x";
import type { LinkData } from "../../src/link/types";
import { renderDom } from "./support/render";

const url = "https://www.example.com/a";
const found: LinkData = { url, kind: "page", site: "Example", title: "A <b>title</b>" };

async function show(link: Partial<LinkData>) {
	const { root } = await renderDom(LinkFace, { props: { link: { ...found, ...link } } });
	return root;
}
const player = { src: "https://player.example.com/1?parent={host}", height: 175, keeps: true };

afterEach(() => {
	vi.unstubAllGlobals();
});

describe("a link to another site", () => {
	it("shows a post at Instagram as it is there, from what is known of it", async () => {
		vi.stubGlobal("fetch", vi.fn<typeof fetch>().mockRejectedValue(new Error("too slow")));
		const post: Partial<LinkData> = {
			kind: "post",
			site: "Instagram",
			url: "https://www.instagram.com/reel/Cu-X/",
			said: '1 likes, 29 comments - some.one on September 29, 2021: "Hello @other". ',
			text: "Hello @other",
			cover: "https://elsewhere.test/a.jpg",
			player: { src: "https://www.instagram.com/reel/Cu-X/embed/captioned/", grows: true },
		};
		const root = await show(post);
		expect(root.querySelector("iframe, [data-post]")).toBeNull();
		const words = [...root.querySelectorAll(".insta-words > :not(a)")].map((part) =>
			part.textContent.replaceAll(/\s+/gu, " ").trim(),
		);
		expect(words).toStrictEqual([
			"1 like",
			"some.one Hello @other",
			"View all 29 comments",
			"September 29, 2021",
		]);
		expect(root.querySelector("[aria-label^='Play']")?.getAttribute("href")).toBe(post.url);
		// One picture has nothing to be turned.
		expect(root.querySelector("button")).toBeNull();
		// With too little to show it, there is what Instagram has for this.
		const bare = await show({ ...post, said: undefined });
		expect(bare.querySelector(".insta")).toBeNull();
		expect(bare.querySelector("[data-post], blockquote")).not.toBeNull();
	});

	it("draws a post at Telegram itself, and has their frame for what it cannot draw", async () => {
		const P = "tgme_widget_message_";
		const frame = (more: string) =>
			`<div class="${P}bubble"><a class="${P}owner_name">Some Body</a><div class="${P}text">Hello <b>all</b>, <a href="https://a.test/">there</a>.</div>${more}</div>`;
		const asked = vi.fn<typeof fetch>().mockResolvedValueOnce(new Response(frame("")));
		vi.stubGlobal("fetch", asked);
		const src = "https://t.me/somebody/12?embed=1&dark={dark}";
		const post: Partial<LinkData> = {
			kind: "post",
			site: "Telegram",
			url: "https://t.me/somebody/12",
			player: { src, grows: true },
		};
		const root = await show(post);
		expect(root.querySelector("iframe, [data-post]")).toBeNull();
		expect(root.querySelector("blockquote")?.textContent).toBe("Hello all, there.");
		expect(root.querySelector("blockquote a")?.getAttribute("href")).toBe("https://a.test/");
		asked.mockResolvedValueOnce(new Response(frame(`<div class="${P}poll"></div>`)));
		const theirs = await show(post);
		expect(theirs.querySelector("figure")?.dataset.post).toBe(src);
	});

	it("asks nobody for a post that only says it is of Instagram", async () => {
		const asked = vi.fn<typeof fetch>().mockRejectedValue(new Error("too slow"));
		vi.stubGlobal("fetch", asked);
		await show({
			kind: "post",
			site: "Instagram",
			url: "https://elsewhere.test/@some.one/123",
			text: "Hello",
			player: { src: "", here: true, grows: true },
		});
		expect(asked).not.toHaveBeenCalled();
	});

	it("is one link for a page, with the title as text", async () => {
		const root = await show({ text: "About it" });
		const links = [...root.querySelectorAll("a")];
		expect(links).toHaveLength(1);
		expect(links[0]?.getAttribute("href")).toBe(url);
		expect(links[0]?.getAttribute("rel")).toContain("noopener");
		expect(links[0]?.textContent).toMatch(/Example\s*A <b>title<\/b>\s*About it/u);
		expect(root.querySelector("iframe, details")).toBeNull();
	});

	it("shows a player as its site made it, once somebody is near, and in a sandbox", async () => {
		const root = await show({ kind: "sound", author: "Somebody", player });
		expect(root.querySelector("figure")?.className).toMatch(/\bembed embed-own\b/u);
		expect(root.querySelector("figure > iframe")).toBeNull();
		const frame = root.querySelector("template")?.content.querySelector("iframe");
		expect(frame?.getAttribute("loading")).toBe("lazy");
		expect(frame?.getAttribute("sandbox")).not.toContain("allow-top-navigation");
		expect(frame?.getAttribute("title")).toBe("A <b>title</b> (Example)");
		expect(frame?.getAttribute("src")).toMatch(/^https:/u);
		expect(frame?.getAttribute("src")).not.toContain("{host}");
		expect(root.querySelector("figcaption")).toBeNull();
	});

	it("has a card in the place of a player from the start, which goes when that is there", async () => {
		const root = await show({ kind: "sound", player, cover: "https://elsewhere.test/a.jpg" });
		const card = root.querySelector<HTMLElement>(".embed-wait");
		expect(card?.getAttribute("href")).toBe(url);
		expect(card?.textContent).toMatch(/Example\s*A <b>title<\/b>/u);
		expect(card?.querySelector("img")?.getAttribute("src")).toMatch(/^\/og\/link\.webp/u);
		const frame = root.querySelector("template")?.content.querySelector("iframe");
		expect(frame?.getAttribute("fetchpriority")).toBe("low");
	});

	it("keeps the player of a song for when it is asked for, out of sight", async () => {
		const src = "https://open.spotify.com/embed/track/1";
		const root = await show({
			kind: "sound",
			url: "https://open.spotify.com/track/1",
			site: "Spotify",
			author: "Somebody",
			player: { src, obeys: true },
		});
		const card = root.querySelector(".song-code");
		expect(card?.querySelector("button")?.getAttribute("aria-label")).toBe("Play");
		expect(card?.querySelector("audio")).toBeNull();
		const frame = card?.querySelector("iframe");
		expect(frame?.hasAttribute("src")).toBe(false);
		expect(frame?.dataset.src).toBe(src);
		expect(frame?.parentElement?.hasAttribute("inert")).toBe(true);
		// Its name leads to its site, and so does what is said when it cannot be played.
		const ways = [...(card?.querySelectorAll("a") ?? [])];
		expect(ways.map((way) => way.getAttribute("href"))).toStrictEqual([
			"https://open.spotify.com/track/1",
			"https://open.spotify.com/track/1",
		]);
		expect(ways.at(1)?.textContent).toMatch(/Listen at Spotify/u);
	});

	it("shows music and games as what their site is known by", async () => {
		const cover = "https://elsewhere.test/a.jpg";
		const looks: [string, string][] = [
			["https://music.163.com/album?id=1", "[data-part=arm]"],
			["https://open.spotify.com/track/1", "[data-part=scan]"],
			["https://y.qq.com/n/ryqq/songDetail/1", ".song-cd [data-part=disc]"],
			["https://www.mixcloud.com/a/b/", ".song-tape [data-part=window]"],
			["https://www.xiaoyuzhoufm.com/episode/1", ".song-planet [data-part=sleeve]"],
			["https://some.bandcamp.com/album/a", ".song-record [data-part=disc]"],
			// What has a shape of its own is on no card.
			["https://some.bandcamp.com/album/a", ".song-thing"],
			["https://open.spotify.com/track/1", ".song:not(.song-thing)"],
		];
		for (const [address, part] of looks) {
			// oxlint-disable-next-line no-await-in-loop -- one after the other, to say which it was
			const root = await show({ kind: "sound", url: address, cover, author: "Somebody" });
			expect(root.querySelector(part), address).not.toBeNull();
		}
		const game = await show({
			kind: "game",
			url: "https://store.steampowered.com/app/1/",
			title: "Game on Steam",
			text: "What it is about",
			cover,
		});
		expect(game.querySelector("[data-part=disc]")).toBeNull();
		expect(game.querySelector("a")?.textContent).toMatch(/Example\s*Game\s*What it is about/u);
	});

	it("has a card of its own for a song at NetEase, which fetches nothing until it is played", async () => {
		const song = { kind: "sound", site: "网易云音乐", author: "Somebody" } as const;
		const file = { src: "https://music.163.com/1.mp3", file: true };
		const root = await show({ ...song, url: "https://music.163.com/song?id=1", player: file });
		expect(root.querySelector("iframe")).toBeNull();
		expect(root.querySelector("audio")?.getAttribute("preload")).toBe("none");
		expect(root.querySelector("a:not([data-elsewhere])")?.textContent).toContain("A <b>title</b>");
		// A list is nothing to play: the card is one link.
		const list = await show({ ...song, url: "https://music.163.com/playlist?id=1" });
		expect(list.querySelector("audio, iframe, button")).toBeNull();
		expect(list.querySelectorAll("a")).toHaveLength(1);
	});

	it("keeps a film behind its picture, and begins when that is pressed", async () => {
		const video = {
			kind: "video",
			player: { src: "https://player.example.com/1", starts: "autoplay=1", ratio: 0.5625 },
		} as const;
		const stage = await show({ ...video, cover: "/media/a.jpg" });
		expect(stage.querySelector("figure")?.className).toMatch(/\bembed-stage\b/u);
		expect(stage.querySelector("details")?.hasAttribute("open")).toBe(false);
		expect(stage.querySelector("details > iframe")?.getAttribute("src")).toBe(
			"https://player.example.com/1?autoplay=1",
		);
		expect(stage.querySelector("summary")?.textContent).toMatch(/Play\s+A <b>title<\/b>/u);
		expect(stage.querySelector("figcaption")?.textContent).toContain("A <b>title</b>");
		expect(stage.querySelector("figcaption a")?.getAttribute("aria-label")).toBe("Open in Example");
		const plain = await show(video);
		expect(
			plain.querySelector("template")?.content.querySelector("iframe")?.getAttribute("src"),
		).toBe(video.player.src);
	});

	it("asks YouTube for nothing before the key is pressed, also where there is no picture", async () => {
		const src = "https://www.youtube-nocookie.com/embed/videoseries?list=PL12";
		const list = await show({ kind: "video", player: { src, starts: "autoplay=1", ratio: 2 } });
		expect(list.querySelector("template, img")).toBeNull();
		expect(list.querySelector("details")?.hasAttribute("open")).toBe(false);
		const frame = list.querySelector("details > iframe");
		expect(frame?.getAttribute("src")).toBe(`${src}&autoplay=1`);
		expect(frame?.getAttribute("loading")).toBe("lazy");
	});

	it("shows the picture of another site through this one", async () => {
		const own = await show({ cover: "https://ink.test/media/a.jpg" });
		expect(own.querySelector("img")?.getAttribute("src")).toMatch(/\S/u);
		const other = await show({ cover: "https://elsewhere.test/a.jpg" });
		expect(other.querySelector("img")?.getAttribute("src")).toMatch(/^\/og\/link\.webp\?/u);
		expect(other.querySelector("img")?.getAttribute("srcset")).not.toMatch(/(?:^|, )https?:/u);
	});

	it("finds a cover that lies at Inkstone also for a song and a post at Instagram", async () => {
		vi.stubGlobal("fetch", vi.fn<typeof fetch>().mockRejectedValue(new Error("too slow")));
		const cover = "/media/a.webp";
		const covers = async (link: Partial<LinkData>) => {
			const root = await show({ ...link, cover });
			return [...root.querySelectorAll("img.embed-cover")].map((img) =>
				new URL(img.getAttribute("src") ?? "", url).searchParams.get("src"),
			);
		};
		const song = await covers({ kind: "sound", url: "https://some.bandcamp.com/album/a" });
		const post = await covers({
			kind: "post",
			site: "Instagram",
			url: "https://www.instagram.com/p/Cu-X/",
			said: '1 likes, 29 comments - some.one on September 29, 2021: "Hello". ',
			text: "Hello",
			player: { src: "https://www.instagram.com/p/Cu-X/embed/captioned/", grows: true },
		});
		expect(song).not.toHaveLength(0);
		expect(post).not.toHaveLength(0);
		expect(new Set([...song, ...post])).toStrictEqual(new Set(["https://ink.test/media/a.webp"]));
	});

	it("is a card for a song that cannot be played here", async () => {
		const root = await show({ kind: "sound", player: undefined, author: "Somebody" });
		expect(root.querySelector("iframe, audio, details")).toBeNull();
		expect(root.querySelector("a.song")?.getAttribute("href")).toBe(url);
	});

	it("plays a file with the browser's own player", async () => {
		const file = { src: "https://example.com/a.mp3", file: true };
		const root = await show({ kind: "sound", player: file });
		expect(root.querySelector("iframe")).toBeNull();
		expect(root.querySelector("audio")?.getAttribute("src")).toBe(file.src);
	});

	it("quotes a post, and says who, and where it is from", async () => {
		const root = await show({ kind: "post", author: "Somebody", text: "Hello" });
		expect(root.querySelector("blockquote")?.textContent).toBe("Hello");
		expect(root.querySelector("blockquote")?.getAttribute("cite")).toBe(url);
		expect(root.querySelector("blockquote ~ p")?.textContent).toMatch(/Somebody\s*Example/u);
	});

	it.each(["light", "light dark"] as const)(
		"has nothing white behind a post whose page says %s, whatever it wears",
		async (scheme) => {
			const same = x(scheme === "light" ? frames.light : frames.system);
			const wide = { src: "https://post.test/1", grows: true } as const;
			const root = await show({ kind: "post", player: { ...wide, scheme } });
			expect(root.querySelector("figure")?.dataset.postClass?.split(" ")).toContain(same);
			const other = await show({ kind: "post", player: wide });
			expect(other.querySelector("figure")?.dataset.postClass?.split(" ")).not.toContain(same);
		},
	);

	it("quotes it until the real one has come, which a script asks for", async () => {
		const src = "https://post.example.com/1/embed";
		const root = await show({
			kind: "post",
			text: "Hello",
			player: { src, grows: true },
		});
		expect(root.querySelector("blockquote")?.textContent).toBe("Hello");
		expect(root.querySelector("iframe")).toBeNull();
		expect(root.querySelector("figure")?.dataset.post).toBe(src);
		// One that is white on a dark page too stays a quotation, unless it has no words.
		const light = { kind: "post", player: { src, grows: true, light: true } } as const;
		const quoted = await show({ ...light, text: "Hello" });
		expect(quoted.querySelector("figure")?.dataset.post).toBeUndefined();
		const wordless = await show(light);
		expect(wordless.querySelector("figure")?.dataset.post).toBe(src);
	});
});
