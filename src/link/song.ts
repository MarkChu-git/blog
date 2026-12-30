import { barsOf } from "./look";
import { askNetease, readNetease, type NeteaseAnswer } from "./netease";
import type { LinkData, Said } from "./types";

/**
 * What is on the card of a song or a game. A link card of Inkstone has it already. A frame has
 * often nothing but a number, so its site is asked while the page is made, for no longer than a
 * moment.
 */
type Question = (url: URL) => Promise<Said | undefined>;

/** Cloudflare keeps the answer, also when the page is cleared. */
const KEPT = { cf: { cacheEverything: true, cacheTtlByStatus: { "200-299": 604_800 } } };

const question =
	<Answer>(
		at: (url: URL) => string | undefined,
		read: (answer: Answer) => Said | undefined,
	): Question =>
	async (url) => {
		const address = at(url);
		if (!address) {
			return;
		}
		const response = await fetch(address, { ...KEPT, signal: AbortSignal.timeout(2500) });
		if (!response.ok) {
			return;
		}
		return read(await response.json<Answer>());
	};

/** The question most sites have an answer to (oembed.com). */
const oembed = (address: string) =>
	question<{ title?: string; author_name?: string; thumbnail_url?: string }>(
		(url) => {
			const at = new URL(address);
			// A player of SoundCloud has what it plays inside of its address.
			at.searchParams.set("url", url.searchParams.get("url") ?? url.href);
			at.searchParams.set("format", "json");
			return at.href;
		},
		({ title, author_name: by, thumbnail_url: cover }) =>
			title ? { title: by ? title.replace(` by ${by}`, "") : title, by, cover } : undefined,
	);

interface QqAnswer {
	data?: {
		name: string;
		singer: { name: string }[];
		album: { mid: string; name: string };
	}[];
}
type SteamAnswer = Record<
	string,
	{ data?: { name: string; short_description?: string; header_image?: string } }
>;

const QUESTIONS: [RegExp, Question][] = [
	[/(?:^|\.)music\.163\.com$/u, question<NeteaseAnswer>(askNetease, readNetease)],
	[/(?:^|\.)spotify\.com$/u, oembed("https://open.spotify.com/oembed")],
	[/(?:^|\.)soundcloud\.com$/u, oembed("https://soundcloud.com/oembed")],
	[/(?:^|\.)deezer\.com$/u, oembed("https://api.deezer.com/oembed")],
	[/(?:^|\.)mixcloud\.com$/u, oembed("https://app.mixcloud.com/oembed/")],
	[
		/(?:^|\.)y\.qq\.com$/u,
		question<QqAnswer>(
			(url) => {
				const id =
					url.searchParams.get("songmid") ?? /\/songDetail\/(\w+)/u.exec(url.pathname)?.[1];
				return (
					id &&
					`https://c.y.qq.com/v8/fcg-bin/fcg_play_single_song.fcg?${new URLSearchParams({ songmid: id, format: "json" }).toString()}`
				);
			},
			({ data }) => {
				const song = data?.at(0);
				return (
					song && {
						title: song.name,
						by: `${song.singer.map(({ name }) => name).join(" / ")} · ${song.album.name}`,
						cover: `https://y.gtimg.cn/music/photo_new/T002R500x500M000${song.album.mid}.jpg`,
					}
				);
			},
		),
	],
	[
		/^store\.steampowered\.com$/u,
		question<SteamAnswer>(
			(url) => {
				const id = /^\/app\/(\d+)/u.exec(url.pathname)?.[1];
				return id && `https://store.steampowered.com/api/appdetails?appids=${id}&filters=basic`;
			},
			(answer) => {
				const game = Object.values(answer)[0]?.data;
				return game && { title: game.name, by: game.short_description, cover: game.header_image };
			},
		),
	],
];

async function ask(url: URL): Promise<Said | undefined> {
	try {
		return await QUESTIONS.find(([host]) => host.test(url.hostname))?.[1](url);
	} catch {
		// The card has a name and a way there without it.
		return undefined;
	}
}

/** What a site writes around the name of a thing. */
const AROUND = [
	/^(?:Listen to )?(.+?) - (?:\w+ )?(?:album|playlist|single|ep|compilation)(?: by .+)? \| Spotify$/iu,
	/^Spotify Embed: (.+)$/u,
	/^(.+) on Steam$/u,
];
/** Whose it is, in what a site says of it. */
const BY: [RegExp, (parts: RegExpExecArray) => string][] = [
	[
		/由\s*(.+?)\s*演唱(?:，收录于《(.+?)》)?/u,
		([, singer = "", album]) => [singer, album].filter(Boolean).join(" · "),
	],
	// Spotify and Deezer
	[/^(?:playlist|podcast) · ([^·]+?) ·/iu, ([, who = ""]) => who],
	[/^(.+?) (?:·.* )?[·-] (?:song|album|playlist|single|ep|episode)\b/iu, ([, who = ""]) => who],
];

/** `about` is said of a game or a talk, which is more than whose it is. */
export async function saidOf(link: LinkData): Promise<Said> {
	const { site, text = "", author, cover } = link;
	const title = AROUND.map((around) => around.exec(link.title)?.[1]).find(Boolean) ?? link.title;
	// TIDAL has both in the name.
	const [, singer, song] = site === "TIDAL" ? (/^(.+?) - (.+)$/u.exec(link.title) ?? []) : [];
	if (singer && song) {
		return { title: song, by: singer, cover };
	}
	const who = BY.map(([form, read]) => {
		const parts = form.exec(text);
		return parts ? read(parts) : undefined;
	}).find(Boolean);
	const by = who ?? (author === site ? undefined : author);
	if (by || cover) {
		// Without a player there is room to say more, and a game has no singer.
		return { title, by: by ?? (link.player ? undefined : text), cover };
	}
	const url = new URL(link.url);
	const asked = await ask(url);
	// A name the writer gave it is the better one, and a host is no name.
	const isHost = title === url.hostname || title === site || /^[\w.-]+\.\w+$/u.test(title);
	return { title: isHost ? (asked?.title ?? site) : title, by: asked?.by, cover: asked?.cover };
}

/** The page of a song at SoundCloud says where its picture is, and nothing else does. */
export async function waveOf(url: URL): Promise<string | undefined> {
	const wait = { ...KEPT, signal: AbortSignal.timeout(2500) };
	try {
		const page = await fetch(url, wait);
		if (!page.ok) {
			return undefined;
		}
		const html = await page.text();
		const address = /https:[\\/]+wave\.sndcdn\.com[\\/]+(\w+\.json)/u.exec(html)?.[1];
		if (!address) {
			return undefined;
		}
		const wave = await fetch(`https://wave.sndcdn.com/${address}`, wait);
		if (!wave.ok) {
			return undefined;
		}
		return barsOf(await wave.json<{ samples: number[]; height: number }>());
	} catch {
		return undefined;
	}
}
