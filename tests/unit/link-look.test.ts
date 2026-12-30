import { describe, expect, it } from "vite-plus/test";

import { barsOf, isThing, lookOf, spotifyCode, type Look } from "../../src/link/look";

/** Each bar as where it is, where it begins and how tall it is. */
const bars = (samples: number[], height = 150) =>
	[...barsOf({ samples, height }).matchAll(/M([\d.]+) ([\d.]+)h2\.6v([\d.]+)h-2\.6z/gu)].map(
		([, x, y, tall]) => [Number(x), Number(y), Number(tall)],
	);

describe("the look of music", () => {
	it.each<[string, Look]>([
		["music.163.com", "turntable"],
		["y.music.163.com", "turntable"],
		["spotify.com", "code"],
		["open.spotify.com", "code"],
		["soundcloud.com", "wave"],
		["m.soundcloud.com", "wave"],
		["y.qq.com", "cd"],
		["i.y.qq.com", "cd"],
		["deezer.com", "heart"],
		["www.deezer.com", "heart"],
		["tidal.com", "black"],
		["listen.tidal.com", "black"],
		["mixcloud.com", "tape"],
		["www.mixcloud.com", "tape"],
		["xiaoyuzhoufm.com", "planet"],
		["www.xiaoyuzhoufm.com", "planet"],
		["store.steampowered.com", "game"],
	])("at %s is a %s", (host, look) => {
		expect(lookOf(new URL(`https://${host}/a`))).toBe(look);
		// Whoever has put that name before their own has none of its things.
		expect(lookOf(new URL(`https://${host}.example/a`))).toBe("record");
	});

	it.each(["notdeezer.com", "my-tidal.com", "xmusic.163.com", "old.store.steampowered.com"])(
		"at %s, which only sounds like one of them, is a record",
		(host) => {
			expect(lookOf(new URL(`https://${host}/a`))).toBe("record");
		},
	);

	it.each<[Look, boolean]>([
		["record", true],
		["turntable", true],
		["cd", true],
		["tape", true],
		["planet", true],
		["code", false],
		["wave", false],
		["heart", false],
		["black", false],
		["game", false],
	])("lies on the page without a card if it is a thing: %s, %s", (look, thing) => {
		expect(isThing(look)).toBe(thing);
	});
});

describe("the code of Spotify", () => {
	it.each(["track", "album", "playlist", "artist", "episode", "show"])(
		"is that of a %s",
		(what) => {
			expect(spotifyCode(new URL(`https://open.spotify.com/${what}/11dFgh?si=2`))).toBe(
				`https://scannables.scdn.co/uri/plain/png/000000/white/640/spotify:${what}:11dFgh`,
			);
		},
	);

	it.each(["/user/11dFgh", "/track/", "/search"])("is not there for %s", (path) => {
		expect(spotifyCode(new URL(path, "https://open.spotify.com"))).toBeUndefined();
	});
});

describe("the bars of a song", () => {
	it("stand beside each other on one line, each as tall as its quietest moment", () => {
		// Two moments for each of the 96 bars.
		const samples = Array.from({ length: 192 }, () => 90);
		samples.splice(0, 6, 80, 20, 30, 70, 50, 60);
		samples.splice(190, 2, 45, 95);
		const drawn = bars(samples);
		expect(drawn.slice(0, 4)).toStrictEqual([
			[0, 80, 20],
			[4, 70, 30],
			[8, 50, 50],
			[12, 10, 90],
		]);
		expect(drawn.at(-1)).toStrictEqual([380, 55, 45]);
	});

	it("are as loud as the song is for the height it was measured in", () => {
		expect(bars([64], 256)[0]).toStrictEqual([0, 62, 38]);
	});

	it("are one line of a picture with nothing between them", () => {
		expect(barsOf({ samples: [50], height: 150 })).toMatch(/^(?:M\d+ 50h2\.6v50h-2\.6z){96}$/u);
	});

	it("lie flat where nothing was measured", () => {
		const drawn = bars([]);
		expect(drawn).toHaveLength(96);
		expect(drawn.every(([, y, tall]) => y === 96 && tall === 4)).toBe(true);
	});
});
