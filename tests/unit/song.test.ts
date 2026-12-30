import { afterEach, describe, expect, it, vi } from "vite-plus/test";

import { barsOf, lookOf, spotifyCode } from "../../src/link/look";
import { saidOf, waveOf } from "../../src/link/song";
import type { LinkData } from "../../src/link/types";

const link = (more: Partial<LinkData>): LinkData => ({
	url: "https://open.spotify.com/track/1a",
	kind: "sound",
	site: "Spotify",
	title: "Song",
	...more,
});

function answer(...bodies: (string | object)[]) {
	const asked = vi.fn<typeof fetch>();
	for (const body of bodies) {
		asked.mockResolvedValueOnce(
			typeof body === "string" ? new Response(body) : Response.json(body),
		);
	}
	vi.stubGlobal("fetch", asked);
	return asked;
}
const addressOf = (asked: ReturnType<typeof answer>, call = 0) => {
	const at = asked.mock.calls[call]?.[0];
	return at instanceof URL ? at.href : at;
};

afterEach(() => {
	vi.unstubAllGlobals();
});

describe("what is said of a song", () => {
	it.each([
		["Song", "Someone · Song · Song · 2017", "Song", "Someone"],
		["Listen to It - Album by Someone | Spotify", "Someone · Album · 2016", "It", "Someone"],
		["Mix - playlist by Someone | Spotify", "Playlist · Someone · 50 items", "Mix", "Someone"],
		["Song", "Some-one - song - 2001", "Song", "Some-one"],
	])("%s: %s", async (title, text, name, by) => {
		const asked = answer();
		await expect(saidOf(link({ title, text }))).resolves.toMatchObject({ title: name, by });
		expect(asked).not.toHaveBeenCalled();
	});

	it("has the singer in the name at TIDAL", async () => {
		const said = saidOf(link({ site: "TIDAL", title: "Someone - A song - live" }));
		await expect(said).resolves.toMatchObject({ title: "A song - live", by: "Someone" });
	});

	it("does not say the singer twice at Bandcamp", async () => {
		const album = { site: "Someone", title: "It, by Someone", text: "9 track album" };
		await expect(saidOf(link(album))).resolves.toMatchObject({ title: "It" });
	});

	it("keeps the cover of an album that is called what its singer is", async () => {
		const album = { site: "Someone", title: "Someone, by Someone", cover: "https://a.test/a.jpg" };
		await expect(saidOf(link(album))).resolves.toMatchObject({
			title: "Someone",
			cover: "https://a.test/a.jpg",
		});
	});

	it("asks NetEase, whose pages only say what NetEase is", async () => {
		const album = { name: "叶惠美", picUrl: "https://a.test/song.jpg" };
		answer({ songs: [{ name: "晴天", artists: [{ name: "周杰伦" }], album }] });
		const url = "https://music.163.com/song?id=186016";
		const site = "网易云音乐";
		await expect(
			saidOf(link({ url, site, title: site, cover: "https://a.test/logo.jpg" })),
		).resolves.toStrictEqual({
			title: "晴天",
			by: "周杰伦 · 叶惠美",
			cover: "https://a.test/song.jpg",
		});
	});

	it("does not put what is written about a song in the place of a name", async () => {
		const said = link({
			site: "SoundCloud",
			text: "Buy it now",
			cover: "https://a.test/a.jpg",
			player: { src: "https://a.test" },
		});
		await expect(saidOf(said)).resolves.toMatchObject({ by: undefined });
		// Without a player there is room for it.
		await expect(saidOf({ ...said, player: undefined })).resolves.toMatchObject({
			by: "Buy it now",
		});
	});

	it("asks the site of a frame what it plays", async () => {
		const asked = answer({
			title: "Song by Someone",
			author_name: "Someone",
			thumbnail_url: "https://a.test/a.jpg",
		});
		const track = "https://api.soundcloud.com/tracks/293";
		const url = `https://w.soundcloud.com/player/?url=${encodeURIComponent(track)}`;
		await expect(
			saidOf(link({ url, site: "SoundCloud", title: "w.soundcloud.com" })),
		).resolves.toStrictEqual({ title: "Song", by: "Someone", cover: "https://a.test/a.jpg" });
		expect(addressOf(asked)).toBe(
			`https://soundcloud.com/oembed?url=${encodeURIComponent(track)}&format=json`,
		);
	});

	it("asks QQ Music and Steam in their own way", async () => {
		answer({
			data: [{ name: "晴天", singer: [{ name: "周杰伦" }], album: { mid: "00M", name: "叶惠美" } }],
		});
		const url = "https://y.qq.com/n/ryqq/songDetail/0039";
		await expect(saidOf(link({ url, site: "QQ音乐", title: "y.qq.com" }))).resolves.toMatchObject({
			title: "晴天",
			by: "周杰伦 · 叶惠美",
			cover: expect.stringContaining("00M.jpg") as string,
		});
		const asked = answer({ 730: { data: { name: "Game", short_description: "About" } } });
		const game = { url: "https://store.steampowered.com/app/730/", site: "Steam" };
		await expect(
			saidOf(link({ ...game, kind: "game", title: "store.steampowered.com" })),
		).resolves.toMatchObject({ title: "Game", by: "About" });
		expect(addressOf(asked)).toContain("appids=730");
	});
});

describe("what a card is", () => {
	it("follows from its site, and is a record for the others", () => {
		expect(lookOf(new URL("https://y.music.163.com/m/song?id=1"))).toBe("turntable");
		expect(lookOf(new URL("https://w.soundcloud.com/player/"))).toBe("wave");
		expect(lookOf(new URL("https://a.bandcamp.com/"))).toBe("record");
		expect(lookOf(new URL("https://notspotify.com/"))).toBe("record");
	});

	it("has the code of what is at Spotify", () => {
		expect(spotifyCode(new URL("https://open.spotify.com/intl-de/album/1a?si=2"))).toMatch(
			/\/spotify:album:1a$/u,
		);
		expect(spotifyCode(new URL("https://open.spotify.com/"))).toBeUndefined();
	});
});

describe("the wave of a song", () => {
	const page = String.raw`"waveform_url":"https:\/\/wave.sndcdn.com\/abC_m.json"`;
	const song = new URL("https://soundcloud.com/a/b");

	it("is drawn from what SoundCloud measured", async () => {
		const asked = answer(page, { height: 140, samples: Array.from({ length: 1800 }, () => 70) });
		const wave = await waveOf(song);
		expect(addressOf(asked, 1)).toBe("https://wave.sndcdn.com/abC_m.json");
		expect(wave?.match(/M/gu)).toHaveLength(96);
	});

	it("is not there where nothing was measured, or nobody answers", async () => {
		answer("<p>no song</p>");
		await expect(waveOf(song)).resolves.toBeUndefined();
		vi.stubGlobal("fetch", vi.fn<typeof fetch>().mockRejectedValue(new Error("too slow")));
		await expect(waveOf(song)).resolves.toBeUndefined();
	});

	it("stays in its picture, however loud or short the song is", () => {
		for (const samples of [[], [140], [0, 140, 500]]) {
			const tall = [...barsOf({ samples, height: 140 }).matchAll(/v(\d+)/gu)].map(([, v]) =>
				Number(v),
			);
			expect(tall).toHaveLength(96);
			expect(Math.min(...tall)).toBeGreaterThanOrEqual(4);
			expect(Math.max(...tall)).toBeLessThanOrEqual(100);
		}
	});
});
