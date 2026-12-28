/**
 * What the music of each site is on its card (src/components/SongCover.astro): the thing that site
 * is known by, so that a reader knows it before the name is read.
 */
export type Look =
	| "record"
	| "turntable"
	| "code"
	| "wave"
	| "cd"
	| "heart"
	| "black"
	| "tape"
	| "planet"
	| "game";

const LOOKS: [RegExp, Look][] = [
	[/(?:^|\.)music\.163\.com$/u, "turntable"],
	[/(?:^|\.)spotify\.com$/u, "code"],
	[/(?:^|\.)soundcloud\.com$/u, "wave"],
	[/(?:^|\.)y\.qq\.com$/u, "cd"],
	[/(?:^|\.)deezer\.com$/u, "heart"],
	[/(?:^|\.)tidal\.com$/u, "black"],
	[/(?:^|\.)mixcloud\.com$/u, "tape"],
	[/(?:^|\.)xiaoyuzhoufm\.com$/u, "planet"],
	[/^store\.steampowered\.com$/u, "game"],
];

/** What has a shape of its own lies on the page as it is, and the others are cards. */
export const isThing = (look: Look): boolean =>
	["record", "turntable", "cd", "tape", "planet"].includes(look);

/** A record in its sleeve is for everybody else, and for Bandcamp, which sells them. */
export const lookOf = (url: URL): Look =>
	LOOKS.find(([host]) => host.test(url.hostname))?.[1] ?? "record";

/** The picture Spotify's app finds a song by when a phone is held over it. */
export function spotifyCode(url: URL): string | undefined {
	const [, what, id] =
		/\/(track|album|playlist|artist|episode|show)\/(\w+)/u.exec(url.pathname) ?? [];
	return what && id
		? `https://scannables.scdn.co/uri/plain/png/000000/white/640/spotify:${what}:${id}`
		: undefined;
}

/** How many bars there is room for. */
const BARS = 96;

/** The loudness of a song as the bars of its picture, 4 wide and up to 100 high. */
export function barsOf({ samples, height }: { samples: number[]; height: number }): string {
	const part = samples.length / BARS;
	return Array.from({ length: BARS }, (_, bar) => {
		const some = samples.slice(Math.floor(bar * part), Math.ceil((bar + 1) * part));
		// Its quietest moment, since the loudest is much the same in every bar of most songs.
		const loud = some.length > 0 ? Math.min(...some) : 0;
		const tall = Math.min(100, Math.max(4, Math.round((loud / height) * 150)));
		return `M${bar * 4} ${100 - tall}h2.6v${tall}h-2.6z`;
	}).join("");
}
