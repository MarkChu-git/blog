import { DomUtils, parseDocument } from "htmlparser2";
import { describe, expect, it } from "vite-plus/test";

import { fromCard, fromFrame } from "../../src/link/read";
import { knownSite, readUrl } from "../../src/link/sites";

const element = (html: string) => {
	const found = DomUtils.findOne(() => true, parseDocument(html).children);
	if (!found) {
		throw new Error("no element");
	}
	return found;
};

const playerOf = (address: string) => {
	const url = readUrl(address);
	return url && knownSite(url).player?.src;
};

const nameOf = (address: string) => knownSite(new URL(address)).name;

describe("players that follow from the address", () => {
	it("calls only the maps of Google that", () => {
		expect(nameOf("https://www.google.com/maps?q=a")).toBe("Google Maps");
		expect(nameOf("https://maps.google.com/?q=a")).toBe("Google Maps");
		expect(nameOf("https://www.google.com/about/")).toBeUndefined();
	});

	it.each([
		["https://youtu.be/dQw4w9WgXcQ?si=x", "youtube-nocookie.com/embed/dQw4w9WgXcQ"],
		["https://www.youtube.com/shorts/dQw4w9WgXcQ", "youtube-nocookie.com/embed/dQw4w9WgXcQ"],
		["https://www.bilibili.com/video/BV1GJ411x7h7", "bvid=BV1GJ411x7h7"],
		["https://vimeo.com/76979871", "player.vimeo.com/video/76979871"],
		["https://music.apple.com/us/album/a/1?i=2", "embed.music.apple.com/us/album/a/1?i=2"],
		["https://open.spotify.com/intl-de/track/11dFgh", "open.spotify.com/embed/track/11dFgh"],
		["https://soundcloud.com/a/b-c?si=1", "url=https%3A%2F%2Fsoundcloud.com%2Fa%2Fb-c"],
		["https://music.163.com/#/song?id=186016", "id=186016"],
		["https://www.figma.com/design/abc/Name", "figma.com"],
		["https://www.google.com/maps/place/West+Lake/@30.24,120.13,14z", "ll=30.24%2C120.13&z=14"],
		["https://x.com/jack/status/20", "platform.twitter.com/embed/Tweet.html?id=20"],
		["https://twitter.com/jack/status/20?s=1", "platform.twitter.com/embed/Tweet.html?id=20"],
		["https://www.threads.net/@a.b/post/Cu-X", "www.threads.com/@a.b/post/Cu-X/embed"],
		["https://www.instagram.com/a/reel/Cu-X/", "instagram.com/reel/Cu-X/embed/captioned/"],
		["https://t.me/telegram/83", "t.me/telegram/83?embed=1"],
		["https://www.reddit.com/r/a/comments/z1c9z/b_c/", "embed.reddit.com/r/a/comments/z1c9z/b_c/?"],
		[
			"https://www.reddit.com/r/a/comments/z1c9z/b_c/d3f/?context=3",
			"embed.reddit.com/r/a/comments/z1c9z/b_c/d3f/?",
		],
		// The words between the two may be missing.
		[
			"https://www.reddit.com/r/a/comments/z1c9z//d3f/",
			"embed.reddit.com/r/a/comments/z1c9z//d3f/?",
		],
		["https://www.reddit.com/r/a/comments/z1c9z/", "embed.reddit.com/r/a/comments/z1c9z/?"],
		[
			"https://sketchfab.com/3d-models/a-b-0123456789abcdef0123456789abcdef",
			"0123456789abcdef/embed",
		],
		["https://www.desmos.com/calculator/pxdn", "desmos.com/calculator/pxdn?embed"],
		["https://www.loom.com/share/e5b8", "loom.com/embed/e5b8"],
		["https://www.ted.com/talks/some_body", "embed.ted.com/talks/some_body"],
		["https://streamable.com/moo", "streamable.com/e/moo"],
		["https://www.nicovideo.jp/watch/sm9", "embed.nicovideo.jp/watch/sm9"],
		["https://www.mixcloud.com/a/b-c/", "feed=%2Fa%2Fb-c%2F"],
	])("%s", (address, part) => {
		const src = playerOf(address);
		expect(src).toContain(part);
		expect(src).toMatch(/^https:\/\//u);
	});

	it("draws a post itself where a package can", () => {
		for (const address of [
			"https://social.example/@a@b.example/12",
			"https://bsky.app/profile/bsky.app/post/3l6oveex3ii2l",
		]) {
			const url = readUrl(address);
			expect(url && knownSite(url), address).toMatchObject({
				kind: "post",
				player: { here: true, grows: true },
			});
		}
	});

	it("begins only where a key of ours has been pressed", () => {
		for (const address of [
			"https://youtu.be/dQw4w9WgXcQ",
			"https://www.bilibili.com/video/BV1GJ411x7h7",
			"https://vimeo.com/76979871",
			"https://soundcloud.com/forss/flickermood",
			"https://music.163.com/#/song?id=186016",
			"https://www.twitch.tv/videos/12",
		]) {
			expect(playerOf(address), address).not.toMatch(/auto_?play=(?:1|true)|auto=1/u);
		}
	});

	it("has none for the front page of a site, somebody's profile, or where none can be told to play", () => {
		for (const address of [
			"https://x.com/jack",
			"https://t.me/telegram",
			"https://www.instagram.com/somebody/",
			"https://mastodon.example/@somebody",
			"https://www.mixcloud.com/somebody/uploads/",
			"https://store.steampowered.com/",
			"https://soundcloud.com/somebody",
			// A search is no place.
			"https://www.google.com/search?q=west+lake",
			// The one it has is empty, and would play nothing.
			"https://y.qq.com/n/ryqq/songDetail/0039MnYb0qxYhV",
			"https://www.deezer.com/en/album/12",
		]) {
			expect(playerOf(address), address).toBeUndefined();
		}
	});

	it("has none for a page, and none for what is not a web address", () => {
		expect(playerOf("https://example.com/video")).toBeUndefined();
		for (const text of [
			"javascript:alert(1)",
			"data:text/html,x",
			"file:///etc/passwd",
			"  ",
			"a b",
		]) {
			expect(readUrl(text), text).toBeUndefined();
		}
	});
});

const card = (url: string, parts: Record<string, string> = {}, picture = "") =>
	fromCard(
		element(
			`<figure class="kg-card kg-bookmark-card"><a class="kg-bookmark-container" href="${url}">${Object.entries(
				parts,
			)
				.map(([name, text]) => `<span class="kg-bookmark-${name}">${text}</span>`)
				.join("")}<div class="kg-bookmark-thumbnail">${picture}</div></a></figure>`,
		),
	);

describe("a card of Inkstone", () => {
	it("says what Inkstone found out", () => {
		expect(
			card(
				"https://example.com/a",
				{ title: "A &amp; B", description: "About", author: "Example", publisher: "Ann" },
				'<img src="/media/a.webp">',
			),
		).toStrictEqual({
			url: "https://example.com/a",
			kind: "page",
			site: "Example",
			title: "A & B",
			text: "About",
			said: "About",
			author: "Ann",
			cover: "/media/a.webp",
			player: undefined,
		});
	});

	it("is a record or a film where the address has a player", () => {
		expect(card("https://music.apple.com/us/album/a/1?i=2", { title: "Song" })).toMatchObject({
			kind: "sound",
			site: "Apple Music",
			title: "Song",
		});
		expect(card("https://youtu.be/dQw4w9WgXcQ", { title: "Film" })?.kind).toBe("video");
	});

	it("of a game is a game, which nobody plays on a page", () => {
		expect(card("https://store.steampowered.com/app/730/")).toMatchObject({
			kind: "game",
			site: "Steam",
			player: undefined,
		});
	});

	it("says whose a post is, and what they wrote without what was counted", () => {
		const post = "https://www.instagram.com/p/Cu-X/";
		const description =
			'6,764 likes, 29 comments - someone on September 29, 2021: "One: "two"\nand three". ';
		expect(card(post, { title: 'Some One on Instagram: "One', description })).toMatchObject({
			author: "Some One",
			text: 'One: "two"\nand three',
		});
	});

	it("quotes a post only when it knows what it says", () => {
		const post = "https://bsky.app/profile/a.test/post/1";
		expect(card(post, { description: "Hello" })?.kind).toBe("post");
		expect(card(post)?.kind).toBe("page");
	});

	it("says whose post it is, by the name of its page", () => {
		const post = card("https://social.example/@ada/1", {
			title: "Ada (@ada@social.example)",
			description: "Hello",
		});
		expect(post).toMatchObject({ kind: "post", author: "Ada", text: "Hello" });
	});

	it("falls back to the address, and is nothing without one", () => {
		expect(card("https://www.example.com/a")?.title).toContain("example.com");
		expect(card("javascript:alert(1)")).toBeUndefined();
	});
});

const frame = (attributes: string, caption = "") =>
	fromFrame(
		element(
			`<figure class="kg-card kg-embed-card"><iframe ${attributes}></iframe>${caption}</figure>`,
		),
	);

describe("a frame", () => {
	it("of YouTube is the film, with its picture and the player that sets no cookies", () => {
		expect(
			frame(
				'src="https://www.youtube.com/embed/dQw4w9WgXcQ" title="Film" style="aspect-ratio: 4 / 3"',
			),
		).toMatchObject({
			url: "https://www.youtube.com/watch?v=dQw4w9WgXcQ",
			kind: "video",
			title: "Film",
			cover: "https://i.ytimg.com/vi/dQw4w9WgXcQ/hqdefault.jpg",
			player: {
				src: expect.stringContaining(
					"https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ",
				) as string,
				ratio: 4 / 3,
			},
		});
	});

	it("of Apple is the song, at its page", () => {
		expect(frame('src="https://embed.music.apple.com/us/album/a/1?i=2"')).toMatchObject({
			url: "https://music.apple.com/us/album/a/1?i=2",
			kind: "sound",
			site: "Apple Music",
		});
	});

	it("of a whole podcast is a wide picture, and one episode is a low card", () => {
		const show = "https://embed.podcasts.apple.com/us/podcast/a/id1";
		expect(frame(`src="${show}"`)?.player).toMatchObject({ ratio: 16 / 9 });
		expect(frame(`src="${show}?i=2"`)?.player).toMatchObject({ height: 175 });
		expect(frame(`src="${show}?i="`)?.player).toMatchObject({ ratio: 16 / 9 });
	});

	it.each([
		["open.spotify.com/embed/album/1a?si=2", "https://open.spotify.com/album/1a?si=2"],
		["widget.deezer.com/widget/auto/track/12?a=b", "https://www.deezer.com/track/12"],
		["embed.tidal.com/tracks/12", "https://tidal.com/track/12"],
		["store.steampowered.com/widget/730/12/", "https://store.steampowered.com/app/730/"],
		["player-widget.mixcloud.com/widget/iframe/?feed=%2Fa%2Fb%2F", "https://www.mixcloud.com/a/b/"],
	])("of %s is what its page is about", (src, page) => {
		expect(frame(`src="https://${src}"`)?.url).toBe(page);
	});

	it.each(["//", "https://", "javascript:alert(1)", "//elsewhere.test/a"])(
		"of Mixcloud that names no page of its own (%s) is about itself",
		(feed) => {
			const src = `https://player-widget.mixcloud.com/widget/iframe/?feed=${encodeURIComponent(feed)}`;
			expect(frame(`src="${src}"`)?.url).toBe(src);
		},
	);

	it("of SoundCloud plays what it played", () => {
		const track = encodeURIComponent("https://api.soundcloud.com/tracks/293");
		const link = frame(`src="https://w.soundcloud.com/player/?url=${track}&visual=true"`);
		expect(link).toMatchObject({ kind: "sound", site: "SoundCloud" });
		expect(link?.player?.src).toBe(`https://w.soundcloud.com/player/?url=${track}`);
		expect(link?.player?.src).not.toContain("visual");
	});

	it("of any other site is as large as it says, and named by its caption", () => {
		expect(
			frame(
				'src="https://tool.example.com/x" style="height: 420px"',
				"<figcaption>Try it</figcaption>",
			),
		).toMatchObject({
			kind: "frame",
			site: "tool.example.com",
			title: "Try it",
			player: { src: "https://tool.example.com/x", height: 420 },
		});
	});

	it("is nothing without an address that is encrypted", () => {
		expect(frame('src="http://example.com"')).toBeUndefined();
		expect(frame('src="javascript:alert(1)"')).toBeUndefined();
		expect(frame("")).toBeUndefined();
	});
});
