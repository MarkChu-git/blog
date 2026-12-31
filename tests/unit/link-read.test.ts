import { DomUtils, parseDocument } from "htmlparser2";
import { describe, expect, it, test } from "vite-plus/test";

import { fromCard, fromFrame, fromSong } from "../../src/link/read";

const figure = (inside: string) => {
	const found = DomUtils.findOne(() => true, parseDocument(`<figure>${inside}</figure>`).children);
	if (!found) {
		throw new Error("no element");
	}
	return found;
};

const card = (url: string, inside = "") =>
	fromCard(figure(`<a class="kg-bookmark-container" href="${url}">${inside}</a>`));
const said = (words: string) => `<div class="kg-bookmark-description">${words}</div>`;
const titled = (words: string) => `<div class="kg-bookmark-title">${words}</div>`;

const frame = (src: string, more = "") =>
	fromFrame(figure(`<iframe src="${src}" ${more}></iframe>`));
/** What is quoted of a post at Instagram that is described so. */
const text = (words: string) => card("https://www.instagram.com/p/Cu-X/", said(words))?.text;

describe("a card of Inkstone that says little", () => {
	it("is named by its host, and nothing is made up", () => {
		expect(card("https://www.example.com/a")).toStrictEqual({
			url: "https://www.example.com/a",
			kind: "page",
			site: "example.com",
			title: "example.com",
			author: undefined,
			text: undefined,
			said: undefined,
			cover: undefined,
			player: undefined,
		});
	});

	it("is called after the place on a map", () => {
		expect(card("https://www.google.com/maps/place/West+Lake/@30.24,120.13,14z")).toMatchObject({
			title: "West Lake",
			site: "Google Maps",
		});
	});

	it("has its picture wherever that lies in its frame", () => {
		const picture =
			'<div class="kg-bookmark-thumbnail"><picture><source srcset="/b.avif"><img src="/a.webp"></picture></div>';
		expect(card("https://example.com/a", picture)?.cover).toBe("/a.webp");
	});
});

describe("a post at Instagram", () => {
	it.each([
		['1 like, 0 comments - ada on May 1, 2024: "Hello"', "Hello"],
		['1.2K likes, 3 comments - ada on May 1, 2024: "Hello".', "Hello"],
		['12M likes, 3 comments - ada on May 1, 2024: "Hello"', "Hello"],
	])("is quoted without what was counted: %s", (words, quoted) => {
		expect(text(words)).toBe(quoted);
	});

	it.each([
		'I got 5 likes, and she said: "wow"',
		'5 likes, 0 comments - ada on May 1, 2024: "Hello" and more',
		"5 likes, 0 comments",
	])("is quoted as it is where it only looks like that: %s", (words) => {
		expect(text(words)).toBe(words);
	});
});

describe("whose post it is", () => {
	it.each([
		["Ada on Threads", "Ada"],
		["Ada on Instagram: Hello", "Ada"],
		["Ada (@ada@social.example)", "Ada"],
		["Ada on Threadsafe code", undefined],
		// The name is what the title begins with.
		["Hello\nAda on Threads", undefined],
		["Hello\nAda (@ada@social.example)", undefined],
	])("%s", (title, author) => {
		expect(card("https://social.example/@ada/1", titled(title))?.author).toBe(author);
	});
});

describe("what a frame plays", () => {
	it.each([
		// Known by its host, though its address has no page of its own.
		["https://embed.spotify.com/?uri=spotify:track:1a", "sound"],
		["https://m.music.163.com/a", "sound"],
		["https://c.y.qq.com/a", "sound"],
		["https://spotify.com/a", "sound"],
		["https://twitch.tv/a/b", "video"],
		["https://vimeo.com/event/12/embed", "video"],
		["https://live.bilibili.com/a", "video"],
		["https://player.twitch.tv/?channel=a", "video"],
		["https://v.qq.com/a", "video"],
		["https://player.youku.com/a", "video"],
		["https://www.tiktok.com/a", "video"],
		["https://open.douyin.com/a", "video"],
		["https://geo.dailymotion.com/player.html?video=x1", "video"],
		["https://tool.example.com/a", "frame"],
	])("%s: %s", (src, kind) => {
		expect(frame(src)?.kind).toBe(kind);
	});

	it.each([
		"embed.music.apple.com",
		"embed.podcasts.apple.com",
		"open.spotify.com",
		"w.soundcloud.com",
		"widget.deezer.com",
		"embed.tidal.com",
		"www.mixcloud.com",
		"music.163.com",
		"i.y.qq.com",
		"player.vimeo.com",
		"player.bilibili.com",
		"player.twitch.tv",
		"v.qq.com",
		"player.youku.com",
		"www.tiktok.com",
		"open.douyin.com",
		"www.dailymotion.com",
	])("is not told by the name of %s in front of another one", (host) => {
		expect(frame(`https://${host}.example/a`)?.kind).toBe("frame");
	});

	it("is not told by a host inside of the one that is Apple's", () => {
		expect(frame("https://old.embed.music.apple.com/a")?.kind).toBe("frame");
	});
});

describe("the page behind a frame", () => {
	it.each([
		[
			"https://embed.podcasts.apple.com/us/podcast/a/id1",
			"https://podcasts.apple.com/us/podcast/a/id1",
		],
		["https://widget.deezer.com/widget/dark/album/12", "https://www.deezer.com/album/12"],
		["https://embed.tidal.com/albums/12?layout=a", "https://tidal.com/album/12?layout=a"],
		["https://store.steampowered.com/widget/730", "https://store.steampowered.com/app/730/"],
	])("%s: %s", (src, page) => {
		expect(frame(src)?.url).toBe(page);
	});

	it.each([
		"https://embed.music.apple.com/us/album/a/1",
		"https://open.spotify.com/embed/track/1a",
		"https://widget.deezer.com/widget/dark/album/12",
		"https://embed.tidal.com/albums/12",
		"https://store.steampowered.com/widget/730",
	])("is not looked for in what another address says of %s", (inside) => {
		const src = `https://example.com/a?of=${inside}`;
		expect(frame(src)?.url).toBe(src);
	});

	it("is the frame itself where Mixcloud is told no show", () => {
		const src = "https://player-widget.mixcloud.com/widget/iframe/";
		expect(frame(src)?.url).toBe(src);
	});

	it.each([
		"https://www.youtube.com/about/",
		"https://www.youtube.com/embed/",
		"https://www.youtube.com/old/embed/dQw4w9WgXcQ",
		"https://www.youtube.com.example/embed/dQw4w9WgXcQ",
	])("is no film where there is none: %s", (src) => {
		const link = frame(src);
		expect(link).toMatchObject({ url: src, kind: "frame", player: { src } });
		expect(link?.cover).toBeUndefined();
	});
});

describe("how large a frame is", () => {
	const TOOL = "https://tool.example.com/a";
	const sizeOf = (attributes: string) => {
		const player = frame(TOOL, attributes)?.player;
		return [player?.ratio, player?.height];
	};

	it.each([
		['style="aspect-ratio:16/10"', 1.6],
		['style="aspect-ratio:  16  /  10"', 1.6],
		['style="aspect-ratio: 1.25"', 1.25],
		['style="aspect-ratio: 1.5 / 0.75"', 2],
	])("follows from its shape: %s", (attributes, ratio) => {
		expect(sizeOf(attributes)).toStrictEqual([ratio, undefined]);
	});

	it.each([
		['style="width: 100%; height: 420px"', 420],
		['style="width:100%;height:420px"', 420],
		['style="height:  420px"', 420],
		['height="352"', 352],
		['style="height: 420px" height="352"', 420],
	])("follows from its height in pixels: %s", (attributes, height) => {
		expect(sizeOf(attributes)).toStrictEqual([undefined, height]);
	});

	it.each([
		"",
		'height="100%"',
		'height="37.5"',
		'style="min-height: 420px"',
		'style="height: 50vh"',
	])("is not known from: %s", (attributes) => {
		expect(sizeOf(attributes)).toStrictEqual([undefined, undefined]);
	});
});

describe("a card with a frame in it", () => {
	it("is what the frame shows, wherever that lies", () => {
		const inside = '<div class="a"><iframe src="https://tool.example.com/a"></iframe></div>';
		expect(fromFrame(figure(inside))?.url).toBe("https://tool.example.com/a");
	});

	it("is nothing where the frame is missing", () => {
		expect(fromFrame(figure("<p>Gone</p>"))).toBeUndefined();
	});
});

describe("a player of YouTube", () => {
	const film = "https://www.youtube.com/embed/dQw4w9WgXcQ";
	const own = "https://www.youtube-nocookie.com/embed";

	it("plays a list of films, which has no picture of its own", () => {
		const list = frame("https://www.youtube.com/embed/videoseries?list=PL12");
		expect(list).toMatchObject({
			url: "https://www.youtube.com/playlist?list=PL12",
			player: { src: `${own}/videoseries?list=PL12` },
		});
		expect(list?.cover).toBeUndefined();
	});

	it("is one without a www too", () => {
		expect(frame("https://youtube.com/embed/dQw4w9WgXcQ")?.url).toBe(
			"https://www.youtube.com/watch?v=dQw4w9WgXcQ",
		);
	});

	it("begins where the writer said, and goes on with the list", () => {
		expect(frame(`${film}?start=30&amp;list=PL12`)).toMatchObject({
			url: "https://www.youtube.com/watch?v=dQw4w9WgXcQ&list=PL12&t=30",
			cover: "https://i.ytimg.com/vi/dQw4w9WgXcQ/hqdefault.jpg",
			player: { src: `${own}/dQw4w9WgXcQ?start=30&list=PL12` },
		});
	});

	it("is not one of a site that only sounds like it", () => {
		const other = "https://notyoutube.com/embed/dQw4w9WgXcQ";
		expect(frame(other)).toMatchObject({ url: other, kind: "frame", player: { src: other } });
	});
});

test.each(["notspotify.com", "my-y.qq.com", "notvimeo.com", "nottwitch.tv", "xembed.tidal.co"])(
	"a frame of %s is no player of the site it sounds like",
	(host) => {
		expect(frame(`https://${host}/a`)?.kind).toBe("frame");
	},
);

const song = (address: string, words = "", picture = "") =>
	fromSong(
		figure(
			`<div class="ink-in"><a class="music-song" href="${address}">${picture}<span>${words}</span></a></div>`,
		),
	);

describe("a song by its number at Apple Music", () => {
	it("is played by Apple's own player, with its name for as long as that is not there", () => {
		expect(
			song(
				"https://music.apple.com/us/album/flowing-water/1?i=2&amp;uo=4",
				"<b>Flowing Water</b><small>Guan Pinghu</small>",
				'<img src="https://is1-ssl.mzstatic.com/a.jpg">',
			),
		).toStrictEqual({
			url: "https://music.apple.com/us/album/flowing-water/1?i=2&uo=4",
			kind: "sound",
			site: "Apple Music",
			title: "Flowing Water",
			author: "Guan Pinghu",
			cover: "https://is1-ssl.mzstatic.com/a.jpg",
			player: {
				src: "https://embed.music.apple.com/us/album/flowing-water/1?i=2&theme={theme}",
				height: 175,
				keeps: true,
			},
		});
	});

	it("is played where Inkstone was not told what it is called", () => {
		expect(song("https://music.apple.com/us/song/2", "<b>Apple Music</b>")).toMatchObject({
			title: "Apple Music",
			player: { src: "https://embed.music.apple.com/us/song/2?theme={theme}", height: 175 },
		});
		expect(song("https://music.apple.com/us/song/2")).toMatchObject({
			title: "Apple Music",
			author: undefined,
			cover: undefined,
		});
	});

	it("stays what Inkstone wrote where nothing plays it", () => {
		expect(song("https://example.com/song/2", "<b>A song</b>")).toBeUndefined();
		// A site that is known, and has no player for others.
		expect(song("https://y.qq.com/n/ryqq/songDetail/2", "<b>A song</b>")).toBeUndefined();
		expect(fromSong(figure("<p><b>♪</b></p>"))).toBeUndefined();
	});
});
