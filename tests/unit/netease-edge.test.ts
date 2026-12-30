import { describe, expect, it } from "vite-plus/test";

import { askNetease, netease, neteasePage, readNetease } from "../../src/link/netease";

describe("an address at NetEase", () => {
	it("of a song is the file of it", () => {
		expect(netease(new URL("https://music.163.com/song?id=186016"))).toStrictEqual({
			src: "https://music.163.com/song/media/outer/url?id=186016.mp3",
			file: true,
		});
	});

	it.each([
		"https://music.163.com/",
		"https://music.163.com/song",
		"https://music.163.com/discover?id=186016",
		"https://music.163.com/songs?id=186016",
		"https://music.163.com/song?id=x186016",
		"https://music.163.com/song?id=186016x",
	])("without a song in it plays nothing: %s", (address) => {
		expect(netease(new URL(address))).toBeUndefined();
	});

	it.each([
		["song?id=186016", "https://music.163.com/api/song/detail?ids=[186016]"],
		["album/18905", "https://music.163.com/api/v1/album/18905"],
		["playlist?id=3778678", "https://music.163.com/api/v6/playlist/detail?id=3778678&n=0"],
	])("is asked about where its answer is: %s", (path, question) => {
		expect(askNetease(new URL(path, "https://music.163.com"))).toBe(question);
	});

	it.each(["program?id=1", "djradio?id=1", "discover?id=1", "album?id=x"])(
		"is asked nothing where there is no answer: %s",
		(path) => {
			expect(askNetease(new URL(path, "https://music.163.com"))).toBeUndefined();
		},
	);
});

describe("a frame of its player", () => {
	it.each([
		[0, "playlist"],
		[1, "album"],
		[2, "song"],
		[3, "program"],
		[4, "djradio"],
	])("of kind %i is about a %s", (type, what) => {
		const frame = new URL(`https://music.163.com/outchain/player?type=${type}&id=12`);
		expect(neteasePage(frame)?.href).toBe(`https://music.163.com/${what}?id=12`);
	});

	it.each([
		"https://music.163.com/outchain/player?type=9&id=12",
		"https://music.163.com/outchain/player?type=2",
		"https://music.163.com/m/player?type=2&id=12",
		"https://example.com/outchain/player?type=2&id=12",
		"https://notmusic.163.com/outchain/player?type=2&id=12",
		"https://music.163.com.example/outchain/player?type=2&id=12",
	])("is not %s", (address) => {
		expect(neteasePage(new URL(address))).toBeUndefined();
	});
});

describe("what NetEase answers", () => {
	const cover = "https://p1.test/a.jpg";

	it("about a song names all who sing it, and the album", () => {
		const artists = [{ name: "周杰伦" }, { name: "费玉清" }];
		const album = { name: "依然范特西", picUrl: cover };
		expect(readNetease({ songs: [{ name: "千里之外", artists, album }] })).toStrictEqual({
			title: "千里之外",
			by: "周杰伦 / 费玉清 · 依然范特西",
			cover,
		});
	});

	it("about a playlist names who made it, if anybody is said to have", () => {
		const playlist = { name: "热歌榜", coverImgUrl: cover, creator: { nickname: "网易云音乐" } };
		expect(readNetease({ playlist })).toStrictEqual({ title: "热歌榜", by: "网易云音乐", cover });
		expect(readNetease({ playlist: { name: "热歌榜" } })).toStrictEqual({
			title: "热歌榜",
			by: undefined,
			cover: undefined,
		});
	});

	it("is nothing where it knows of nothing", () => {
		expect(readNetease({})).toBeUndefined();
		expect(readNetease({ songs: [] })).toBeUndefined();
	});
});
