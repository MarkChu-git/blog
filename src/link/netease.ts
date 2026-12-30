import type { Player, Said } from "./types";

/**
 * NetEase Cloud Music (网易云音乐). Its own player is a white bar in every theme and takes seconds to
 * come. A song there is a file, so it is played here without one (src/components/Song.astro).
 */
const API = "https://music.163.com/api";
/** The kinds of its player, by number. */
const KINDS = ["playlist", "album", "song", "program", "djradio"];

const isNetease = (url: URL): boolean => /^(?:y\.)?music\.163\.com$/u.test(url.hostname);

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

interface Named {
	name: string;
}
export interface NeteaseAnswer {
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

export function readNetease({ songs, album, playlist }: NeteaseAnswer): Said | undefined {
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

/** Where NetEase says what something is called. */
export function askNetease(url: URL): string | undefined {
	const place = placeIn(url);
	const question = place && QUESTIONS[place.what]?.(place.id);
	return question && `${API}${question}`;
}
