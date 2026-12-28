import type { LinkData, Player } from "./types";

/**
 * NetEase Cloud Music (网易云音乐). Its own player is a white bar in every theme and takes seconds to
 * come, so this is the one site whose music has a card made here (src/components/Song.astro).
 */
const API = "https://music.163.com/api";
/** The kinds of its player, by number. */
const KINDS = ["playlist", "album", "song", "program", "djradio"];

export const isNetease = (url: URL): boolean => /^(?:y\.)?music\.163\.com$/u.test(url.hostname);

function placeIn(url: URL): { what: string; id: string } | undefined {
	const found = /\/(playlist|album|song|program|djradio)\b\/?(\d+)?/u.exec(url.pathname);
	const id = url.searchParams.get("id") ?? found?.[2];
	return found?.[1] && id && /^\d+$/u.test(id) ? { what: found[1], id } : undefined;
}

/** The page of what a frame of its player plays. */
export function neteasePage(url: URL): URL | undefined {
	const what = KINDS[Number(url.searchParams.get("type") ?? Number.NaN)];
	const id = url.searchParams.get("id");
	return isNetease(url) && url.pathname.startsWith("/outchain/") && what && id
		? new URL(`https://music.163.com/${what}?${new URLSearchParams({ id }).toString()}`)
		: undefined;
}

/**
 * A song is a file at an address of its own. It is not for everybody: some are paid for, or for one
 * country.
 */
export function netease(url: URL): Player | undefined {
	const place = placeIn(url);
	return place?.what === "song"
		? { src: `https://music.163.com/song/media/outer/url?id=${place.id}.mp3`, file: true }
		: undefined;
}

/** What is said of something there, beside its name. */
export interface Song {
	title: string;
	by?: string;
	cover?: string;
}

interface Named {
	name: string;
}
interface Answer {
	songs?: {
		name: string;
		artists: Named[];
		album: Named & { picUrl?: string };
	}[];
	album?: Named & { picUrl?: string; artist: Named };
	playlist?: Named & { coverImgUrl?: string; creator?: { nickname: string } };
}

const QUESTIONS: Record<string, (id: string) => string> = {
	song: (id) => `/song/detail?ids=[${id}]`,
	album: (id) => `/v1/album/${id}`,
	playlist: (id) => `/v6/playlist/detail?id=${id}&n=0`,
};

function readAnswer({ songs, album, playlist }: Answer): Song | undefined {
	// An album comes with its songs, so those are looked at last.
	if (album) {
		return { title: album.name, by: album.artist.name, cover: album.picUrl };
	}
	if (playlist) {
		const { name, creator, coverImgUrl } = playlist;
		return { title: name, by: creator?.nickname, cover: coverImgUrl };
	}
	const song = songs?.at(0);
	return (
		song && {
			title: song.name,
			by: `${song.artists.map(({ name }) => name).join(" / ")} · ${song.album.name}`,
			cover: song.album.picUrl,
		}
	);
}

/** Cloudflare keeps the answer, also when the page is cleared. */
const KEPT = { cf: { cacheEverything: true, cacheTtlByStatus: { "200-299": 604_800 } } };

async function ask(url: URL): Promise<Song | undefined> {
	const place = placeIn(url);
	const question = place && QUESTIONS[place.what]?.(place.id);
	if (!question) {
		return undefined;
	}
	try {
		const response = await fetch(`${API}${question}`, {
			...KEPT,
			signal: AbortSignal.timeout(2500),
		});
		if (!response.ok) {
			return undefined;
		}
		return readAnswer(await response.json<Answer>());
	} catch {
		// The card has a name and a way there without it.
		return undefined;
	}
}

/**
 * What to put on the card. A link card of Inkstone has it already. A frame says nothing but a
 * number, so NetEase is asked, for no longer than a moment.
 */
export async function songOf(link: LinkData): Promise<Song> {
	const { url, site, title, text = "", author, cover } = link;
	const [, singer, , album] = /由\s*(.+?)\s*演唱(，收录于《(.+?)》)?/u.exec(text) ?? [];
	const by = singer ? [singer, album].filter(Boolean).join(" · ") : author;
	const said = { title, by, cover };
	if (by || cover) {
		return said;
	}
	const place = new URL(url);
	const asked = await ask(place);
	// A name the writer gave it is the better one, and a host is no name.
	return { ...said, ...asked, title: title === place.hostname ? (asked?.title ?? site) : title };
}
