import { afterEach, describe, expect, it, vi } from "vite-plus/test";

import { saidOf, waveOf } from "../../src/link/song";
import type { LinkData } from "../../src/link/types";

const link = (more: Partial<LinkData>): LinkData => ({
	url: "https://open.spotify.com/track/1a",
	kind: "sound",
	site: "Spotify",
	title: "Song",
	...more,
});

/** What the other sites answer, one after the other. */
function answer(...answers: Response[]) {
	const asked = vi.fn<typeof fetch>();
	for (const each of answers) {
		asked.mockResolvedValueOnce(each);
	}
	vi.stubGlobal("fetch", asked);
	return asked;
}
const KEPT_A_WEEK = {
	cf: { cacheEverything: true, cacheTtlByStatus: { "200-299": 7 * 24 * 60 * 60 } },
	signal: expect.any(AbortSignal) as AbortSignal,
};

afterEach(() => {
	vi.unstubAllGlobals();
});

const oembed = (at: string, url: string) => `${at}?url=${encodeURIComponent(url)}&format=json`;
const nameOf = async (title: string, more: Partial<LinkData> = {}) => {
	answer(Response.json({ title: "Asked" }));
	const said = await saidOf(link({ title, ...more }));
	return said.title;
};

describe("who is asked about a song", () => {
	it.each([
		[
			"https://spotify.com/track/1a",
			oembed("https://open.spotify.com/oembed", "https://spotify.com/track/1a"),
		],
		[
			"https://open.spotify.com/track/1a",
			oembed("https://open.spotify.com/oembed", "https://open.spotify.com/track/1a"),
		],
		[
			"https://soundcloud.com/a/b",
			oembed("https://soundcloud.com/oembed", "https://soundcloud.com/a/b"),
		],
		[
			"https://deezer.com/track/1",
			oembed("https://api.deezer.com/oembed", "https://deezer.com/track/1"),
		],
		[
			"https://www.deezer.com/track/1",
			oembed("https://api.deezer.com/oembed", "https://www.deezer.com/track/1"),
		],
		[
			"https://mixcloud.com/a/b/",
			oembed("https://app.mixcloud.com/oembed/", "https://mixcloud.com/a/b/"),
		],
		[
			"https://www.mixcloud.com/a/b/",
			oembed("https://app.mixcloud.com/oembed/", "https://www.mixcloud.com/a/b/"),
		],
		["https://music.163.com/song?id=1", "https://music.163.com/api/song/detail?ids=[1]"],
		[
			"https://y.qq.com/n/ryqq/songDetail/0039MnYb0",
			"https://c.y.qq.com/v8/fcg-bin/fcg_play_single_song.fcg?songmid=0039MnYb0&format=json",
		],
		[
			"https://i.y.qq.com/v8/playsong.html?songmid=0039MnYb0",
			"https://c.y.qq.com/v8/fcg-bin/fcg_play_single_song.fcg?songmid=0039MnYb0&format=json",
		],
		[
			"https://store.steampowered.com/app/730/Name/",
			"https://store.steampowered.com/api/appdetails?appids=730&filters=basic",
		],
		[
			"https://store.steampowered.com/agecheck/app/730/",
			"https://store.steampowered.com/api/appdetails?appids=730&filters=basic",
		],
	])("%s", async (url, question) => {
		const asked = answer(Response.json({}));
		await saidOf(link({ url, site: "Site", title: "Site" }));
		// The page waits for it, so there is an end to that, and the answer is kept.
		expect(asked).toHaveBeenCalledExactlyOnceWith(question, KEPT_A_WEEK);
	});

	it.each([
		"https://music.163.com.example/song?id=1",
		"https://open.spotify.com.example/track/1a",
		"https://soundcloud.com.example/a/b",
		"https://www.deezer.com.example/track/1",
		"https://www.mixcloud.com.example/a/b/",
		"https://y.qq.com.example/n/ryqq/songDetail/0039MnYb0",
		"https://store.steampowered.com.example/app/730",
		"https://old.store.steampowered.com/app/730",
		// These have nothing with an answer at the address.
		"https://music.163.com/djradio?id=1",
		"https://y.qq.com/n/ryqq/singer/0025NhlN2yWrP4",
		"https://store.steampowered.com/news/app/730",
	])("nobody for %s", async (url) => {
		const asked = answer(Response.json({ title: "No" }));
		await expect(saidOf(link({ url, site: "Site", title: "Site" }))).resolves.toStrictEqual({
			title: "Site",
			by: undefined,
			cover: undefined,
		});
		expect(asked).not.toHaveBeenCalled();
	});
});

describe("what the answer says", () => {
	const nothing = { title: "Site", by: undefined, cover: undefined };

	it("names everybody who sings at QQ Music", async () => {
		const singer = [{ name: "周杰伦" }, { name: "费玉清" }];
		answer(
			Response.json({ data: [{ name: "千里之外", singer, album: { mid: "00M", name: "依然" } }] }),
		);
		const url = "https://y.qq.com/n/ryqq/songDetail/0039";
		await expect(saidOf(link({ url, site: "Site", title: "Site" }))).resolves.toStrictEqual({
			title: "千里之外",
			by: "周杰伦 / 费玉清 · 依然",
			cover: "https://y.gtimg.cn/music/photo_new/T002R500x500M00000M.jpg",
		});
	});

	it("has the picture of a game", async () => {
		const data = { name: "Game", short_description: "About", header_image: "https://a.test/a.jpg" };
		answer(Response.json({ 730: { data } }));
		const url = "https://store.steampowered.com/app/730";
		await expect(saidOf(link({ url, site: "Site", title: "Site" }))).resolves.toStrictEqual({
			title: "Game",
			by: "About",
			cover: "https://a.test/a.jpg",
		});
	});

	it("keeps a title that has nobody's name in it", async () => {
		answer(Response.json({ title: "Song by Someone" }));
		await expect(saidOf(link({ title: "Spotify" }))).resolves.toMatchObject({
			title: "Song by Someone",
			by: undefined,
		});
	});

	it.each([
		"https://open.spotify.com/track/1a",
		"https://y.qq.com/n/ryqq/songDetail/0039",
		"https://store.steampowered.com/app/730",
	])("is no answer where %s knows of nothing", async (url) => {
		answer(Response.json({}));
		await expect(saidOf(link({ url, site: "Site", title: "Site" }))).resolves.toStrictEqual(
			nothing,
		);
	});

	it("is no answer where it is an error", async () => {
		answer(Response.json({ title: "Not found" }, { status: 404 }));
		await expect(saidOf(link({ site: "Site", title: "Site" }))).resolves.toStrictEqual(nothing);
	});
});

describe("a name", () => {
	it.each([
		["Listen to It - Live album by Someone | Spotify", "It"],
		["It - Single | Spotify", "It"],
		["One - Two - EP by Someone | Spotify", "One - Two"],
		["Spotify Embed: It is", "It is"],
		["Hades II on Steam", "Hades II"],
	])("is without what its site writes around it: %s", async (title, name) => {
		await expect(nameOf(title)).resolves.toBe(name);
	});

	it.each([
		"It - Album by Someone | Spotify for Artists",
		"My Spotify Embed: It",
		"Hades on Steam Deck",
		// What a site writes is one line. More of them are somebody's own.
		"Mine\nIt - Album by Someone | Spotify",
		"Spotify Embed: It\nis mine",
		"Mine\nHades on Steam",
	])("is left as it is where that only looks so: %s", async (title) => {
		await expect(nameOf(title)).resolves.toBe(title);
	});

	it.each(["open.spotify.com", "spotify.com", "m.spotify.co", "Spotify"])(
		"is asked for where there is only a host: %s",
		async (title) => {
			await expect(nameOf(title)).resolves.toBe("Asked");
		},
	);

	it.each(["My favourite song.mp3", "St.Anger, live", "Song"])(
		"stays where the writer gave it one: %s",
		async (title) => {
			await expect(nameOf(title)).resolves.toBe(title);
		},
	);

	it("is not a host in letters of its own either", async () => {
		const host = "xn--80avhe4a.xn--p1ai";
		await expect(nameOf(host, { url: `https://${host}/a`, site: "Музыка" })).resolves.toBe(
			"Музыка",
		);
	});
});

describe("whose it is", () => {
	const cover = "https://a.test/a.jpg";
	const byOf = async (more: Partial<LinkData>) => {
		answer();
		const said = await saidOf(link({ cover, ...more }));
		return said.by;
	};

	it.each([
		["由周杰伦演唱", "周杰伦"],
		["由 周杰伦 演唱", "周杰伦"],
		["由周杰伦演唱，收录于《叶惠美》专辑中", "周杰伦 · 叶惠美"],
		["Someone · It · Song · 2017", "Someone"],
		["Podcast · Someone · 50 episodes", "Someone"],
	])("is in what its site says of it: %s", async (text, by) => {
		await expect(byOf({ text })).resolves.toBe(by);
	});

	it.each(["Best playlist · Someone · 50 items", "Hello.\nSomeone · Song · 2017"])(
		"is not in words that begin in another way: %s",
		async (text) => {
			await expect(byOf({ text, player: { src: "https://a.test" } })).resolves.toBeUndefined();
		},
	);

	it("is who the card names, but not the site itself", async () => {
		await expect(byOf({ author: "Someone", text: "About" })).resolves.toBe("Someone");
		await expect(byOf({ author: "Spotify", text: "About" })).resolves.toBe("About");
	});

	it("is not made up where nothing is said", async () => {
		await expect(byOf({})).resolves.toBe("");
	});

	it.each([
		["Someone - It", "It", "Someone"],
		["Some-one - It - live", "It - live", "Some-one"],
		["It", "It", ""],
		["Mine\nSomeone - It", "Mine\nSomeone - It", ""],
		["Someone - It\nmine", "Someone - It\nmine", ""],
	])("is in the name at TIDAL, if that is one line: %s", async (title, name, by) => {
		answer();
		await expect(saidOf(link({ site: "TIDAL", title, cover }))).resolves.toStrictEqual({
			title: name,
			by,
			cover,
		});
	});

	it("is not in the name anywhere else", async () => {
		await expect(byOf({ title: "Someone - It", text: "About" })).resolves.toBe("About");
	});
});

describe("the wave of a song", () => {
	const song = new URL("https://soundcloud.com/a/b");
	const page = `<script>{"waveform_url":"https://wave.sndcdn.com/abC_m.json"}</script>`;
	const wave = { height: 150, samples: [50] };

	it("is asked for with an end to the waiting, and kept", async () => {
		const asked = answer(new Response(page), Response.json(wave));
		await expect(waveOf(song)).resolves.toMatch(/^M0 50h2\.6v50h-2\.6zM4 50h/u);
		expect(asked.mock.calls).toStrictEqual([
			[song, KEPT_A_WEEK],
			["https://wave.sndcdn.com/abC_m.json", KEPT_A_WEEK],
		]);
	});

	it.each([
		["is an error", page, 404],
		["has none", "<p>No song</p>", 200],
	])("is not looked for on a page that %s", async (_, html, status) => {
		const asked = answer(new Response(html, { status }), Response.json(wave));
		await expect(waveOf(song)).resolves.toBeUndefined();
		expect(asked.mock.calls).toStrictEqual([[song, KEPT_A_WEEK]]);
	});

	it("is not drawn from an error", async () => {
		answer(new Response(page), Response.json(wave, { status: 500 }));
		await expect(waveOf(song)).resolves.toBeUndefined();
	});
});
