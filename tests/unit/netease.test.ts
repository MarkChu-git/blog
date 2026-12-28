import { afterEach, describe, expect, it, vi } from "vite-plus/test";

import { netease, neteasePage } from "../../src/link/netease";
import { saidOf } from "../../src/link/song";
import type { LinkData } from "../../src/link/types";

const SONG = "https://music.163.com/song?id=186016";
const link = (more: Partial<LinkData> = {}): LinkData => ({
	url: SONG,
	kind: "sound",
	site: "网易云音乐",
	title: "music.163.com",
	...more,
});

const page = (query: string) =>
	neteasePage(new URL(`https://music.163.com/outchain/player?${query}`))?.href;

/** What NetEase answers, and what it was asked. */
function answer(body: unknown) {
	const asked = vi.fn<typeof fetch>().mockResolvedValue(Response.json(body));
	vi.stubGlobal("fetch", asked);
	return asked;
}

afterEach(() => {
	vi.unstubAllGlobals();
});

describe("music at NetEase", () => {
	it("knows a song by any of its addresses, and that a list is none", () => {
		for (const address of [
			SONG,
			"https://y.music.163.com/m/song?id=186016&userid=1",
			"https://music.163.com/song/186016/",
		]) {
			expect(netease(new URL(address))?.src, address).toContain("id=186016.mp3");
		}
		expect(netease(new URL("https://music.163.com/album?id=18905"))).toBeUndefined();
		expect(netease(new URL("https://music.163.com/song?id=x"))).toBeUndefined();
	});

	it("finds the page of what a frame of its player plays", () => {
		expect(page("type=2&id=186016&auto=0&height=66")).toBe(SONG);
		expect(page("type=0&id=3778678")).toBe("https://music.163.com/playlist?id=3778678");
		expect(page("id=1")).toBeUndefined();
		expect(neteasePage(new URL(SONG))).toBeUndefined();
	});

	it("asks nobody for what the card says already", async () => {
		const asked = answer({});
		const text = "歌曲名《晴天》，别名《Sunny Day》，由 周杰伦 演唱，收录于《叶惠美》专辑中";
		await expect(saidOf(link({ title: "晴天", text }))).resolves.toMatchObject({
			title: "晴天",
			by: "周杰伦 · 叶惠美",
		});
		expect(asked).not.toHaveBeenCalled();
	});

	it("asks for the name behind a number", async () => {
		const album = { name: "叶惠美", picUrl: "https://p1.test/a.jpg" };
		const asked = answer({ songs: [{ name: "晴天", artists: [{ name: "周杰伦" }], album }] });
		await expect(saidOf(link())).resolves.toStrictEqual({
			title: "晴天",
			by: "周杰伦 · 叶惠美",
			cover: album.picUrl,
		});
		expect(asked.mock.calls[0]?.[0]).toBe("https://music.163.com/api/song/detail?ids=[186016]");
		// The name the writer gave it stays.
		answer({ songs: [{ name: "晴天", artists: [{ name: "周杰伦" }], album }] });
		await expect(saidOf(link({ title: "That song" }))).resolves.toMatchObject({
			title: "That song",
		});
	});

	it("takes an album for itself and not for its first song", async () => {
		const url = "https://music.163.com/album?id=18905";
		answer({
			songs: [{ name: "以父之名" }],
			album: { name: "叶惠美", picUrl: "https://p1.test/a.jpg", artist: { name: "周杰伦" } },
		});
		await expect(saidOf(link({ url }))).resolves.toMatchObject({ title: "叶惠美", by: "周杰伦" });
	});

	it("has the name of the site where there is no answer, or no such song", async () => {
		vi.stubGlobal("fetch", vi.fn<typeof fetch>().mockRejectedValue(new Error("too slow")));
		await expect(saidOf(link())).resolves.toMatchObject({ title: "网易云音乐" });
		answer({ songs: [], code: 200 });
		await expect(saidOf(link())).resolves.toMatchObject({ title: "网易云音乐" });
	});
});
