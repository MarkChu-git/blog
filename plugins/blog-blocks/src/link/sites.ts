import type { LinkKind, Player } from "./types";

/**
 * The sites whose player can be told from the address alone. Most of the web is not in here and
 * need not be: `resolve.ts` asks the 400 sites of the oEmbed list and reads what any page says of
 * itself. These are the ones that are in no list (most of the Chinese ones), or that do better than
 * what they answer (no cookies, the right height, the theme of the page).
 */
interface Site {
	host: RegExp;
	kind: LinkKind;
	/** Where the site does not say its own name. */
	name?: string;
	player?: (url: URL) => Player | undefined;
}

const WIDE = 16 / 9;
const TALL = 9 / 16;

const inPath = (url: URL, pattern: RegExp): (string | undefined)[] =>
	pattern.exec(url.pathname)?.slice(1) ?? [];

/** `1h2m3s`, `90s` or `90`, as YouTube writes where to start. */
function seconds(time: string | null): number {
	const [, h = "0", m = "0", s = "0"] =
		/^(?:(\d+)h)?(?:(\d+)m)?(?:(\d+)s?)?$/u.exec(time ?? "") ?? [];
	return Number(h) * 3600 + Number(m) * 60 + Number(s);
}

function youtube(url: URL): Player | undefined {
	const list = url.searchParams.get("list");
	const [short] = url.hostname.endsWith("youtu.be") ? inPath(url, /^\/([\w-]{6,})/u) : [];
	const [form, inside] = inPath(url, /^\/(embed|shorts|live|v)\/([\w-]{6,})/u);
	const id = url.searchParams.get("v") ?? short ?? inside;
	if (!id && !list) {
		return undefined;
	}
	const src = new URL(`https://www.youtube-nocookie.com/embed/${id ?? "videoseries"}`);
	src.searchParams.set("autoplay", "1");
	const start = seconds(url.searchParams.get("t") ?? url.searchParams.get("start"));
	if (start) {
		src.searchParams.set("start", String(start));
	}
	if (list) {
		src.searchParams.set("list", list);
	}
	return { src: src.href, ratio: form === "shorts" ? TALL : WIDE };
}

function bilibili(url: URL): Player | undefined {
	const [bvid, aid] = inPath(url, /^\/video\/(?:(BV\w+)|av(\d+))/iu);
	if (!bvid && !aid) {
		return undefined;
	}
	const page = url.searchParams.get("p") ?? "1";
	const id = bvid ? `bvid=${bvid}` : `aid=${aid}`;
	return {
		src: `https://player.bilibili.com/player.html?isOutside=true&${id}&p=${encodeURIComponent(page)}&autoplay=1`,
		ratio: WIDE,
	};
}

/** Apple's players are the page's own address on another host. `auto` follows the page's theme. */
function apple(host: string) {
	return (url: URL): Player => {
		const src = new URL(url.pathname, `https://${host}`);
		const one = url.searchParams.get("i");
		if (one) {
			src.searchParams.set("i", one);
		}
		src.searchParams.set("theme", "auto");
		return { src: src.href, height: one || /\/song\//u.test(url.pathname) ? 175 : 450 };
	};
}

function spotify(url: URL): Player | undefined {
	const [what, id] = inPath(url, /\/(track|album|playlist|artist|episode|show)\/(\w+)/u);
	return id
		? {
				src: `https://open.spotify.com/embed/${what}/${id}`,
				height: what === "track" || what === "episode" ? 152 : 352,
			}
		: undefined;
}

function soundcloud(url: URL): Player | undefined {
	const [user, , set] = inPath(url, /^\/([\w-]+)\/((sets\/)?[\w-]+)/u);
	if (!user) {
		return undefined;
	}
	const page = encodeURIComponent(`https://soundcloud.com${url.pathname}`);
	return {
		src: `https://w.soundcloud.com/player/?url=${page}&auto_play=true`,
		height: set ? 450 : 166,
	};
}

const NETEASE = new Map([
	["playlist", 0],
	["album", 1],
	["song", 2],
	["program", 3],
	["djradio", 4],
]);

function netease(url: URL): Player | undefined {
	const [what = "", inside] = inPath(url, /\/(playlist|album|song|program|djradio)\/?(\d+)?/u);
	const id = url.searchParams.get("id") ?? inside;
	const type = NETEASE.get(what);
	if (type === undefined || !id || !/^\d+$/u.test(id)) {
		return undefined;
	}
	const height = what === "song" || what === "program" ? 66 : 430;
	return {
		src: `https://music.163.com/outchain/player?type=${type}&id=${id}&auto=1&height=${height}`,
		height: height + 20,
	};
}

function deezer(url: URL): Player | undefined {
	const [what, id] = inPath(url, /\/(track|album|playlist|artist|show|episode)\/(\d+)/u);
	return id
		? {
				src: `https://widget.deezer.com/widget/auto/${what}/${id}`,
				height: what === "track" || what === "episode" ? 150 : 300,
			}
		: undefined;
}

function tidal(url: URL): Player | undefined {
	const [what, id] = inPath(url, /\/(track|album|playlist)\/([\w-]+)/u);
	return id
		? { src: `https://embed.tidal.com/${what}s/${id}`, height: what === "track" ? 120 : 400 }
		: undefined;
}

/** `{host}` is this site's own name, which Twitch wants to know. Filled in on the page. */
function twitch(url: URL): Player | undefined {
	const [video] = inPath(url, /^\/videos\/(\d+)/u);
	const clip =
		url.hostname === "clips.twitch.tv"
			? inPath(url, /^\/([\w-]+)/u)[0]
			: inPath(url, /\/clip\/([\w-]+)/u)[0];
	if (clip) {
		return {
			src: `https://clips.twitch.tv/embed?clip=${clip}&parent={host}&autoplay=true`,
			ratio: WIDE,
		};
	}
	const [channel] = inPath(url, /^\/(\w+)\/?$/u);
	const what = video ? `video=${video}` : channel && `channel=${channel}`;
	return what
		? { src: `https://player.twitch.tv/?${what}&parent={host}&autoplay=true`, ratio: WIDE }
		: undefined;
}

/**
 * An address in letters. One that is not UTF-8 (`%C4%E3` on an old Chinese site) or has a bare `%`
 * stays as it is: `decodeURIComponent` would throw, and with it the page.
 */
export function readable(text: string): string {
	try {
		return decodeURIComponent(text);
	} catch {
		return text;
	}
}

/** The place in the address of a map: the page itself is always called Google Maps. */
export function placeOf(url: URL): string | undefined {
	const [place] = inPath(url, /\/maps\/(?:place|search)\/([^/@]+)/u);
	return place && readable(place.replaceAll("+", " "));
}

function maps(url: URL): Player | undefined {
	const [at, zoom] = inPath(url, /@(-?[\d.]+,-?[\d.]+)(?:,([\d.]+)z)?/u);
	const q = url.searchParams.get("q") ?? placeOf(url) ?? at;
	if (!q) {
		return undefined;
	}
	const search = new URLSearchParams({ q, output: "embed" });
	if (at) {
		// Without it, a name that is found in several countries shows the whole world.
		search.set("ll", at);
		search.set("z", zoom ?? "14");
	}
	return { src: `https://maps.google.com/maps?${search}`, ratio: 3 / 2 };
}

/** A player whose address is the page's with an id put into another one. */
const byId =
	(pattern: RegExp, src: (id: string, rest: string) => string, ratio: number) =>
	(url: URL): Player | undefined => {
		const [id, rest = ""] = inPath(url, pattern);
		return id ? { src: src(id, rest), ratio } : undefined;
	};

const SITES: Site[] = [
	{ host: /(?:^|\.)(?:youtube(?:-nocookie)?\.com|youtu\.be)$/u, kind: "video", player: youtube },
	{ host: /(?:^|\.)bilibili\.com$/u, kind: "video", player: bilibili },
	{
		host: /(?:^|\.)vimeo\.com$/u,
		kind: "video",
		player: byId(
			/^\/(?:video\/)?(\d+)(?:\/(\w+))?/u,
			(id, hash) =>
				`https://player.vimeo.com/video/${id}?autoplay=1&dnt=1${hash ? `&h=${hash}` : ""}`,
			WIDE,
		),
	},
	{
		host: /^v\.qq\.com$/u,
		kind: "video",
		player: byId(
			/\/x\/(?:page|cover\/\w+)\/(\w+)\.html/u,
			(id) => `https://v.qq.com/txp/iframe/player.html?vid=${id}&autoplay=1`,
			WIDE,
		),
	},
	{
		host: /(?:^|\.)youku\.com$/u,
		kind: "video",
		player: byId(/\/id_([\w=]+)/u, (id) => `https://player.youku.com/embed/${id}`, WIDE),
	},
	{
		host: /(?:^|\.)douyin\.com$/u,
		kind: "video",
		player: byId(
			/\/video\/(\d+)/u,
			(id) => `https://open.douyin.com/player/video?vid=${id}&autoplay=1`,
			TALL,
		),
	},
	{
		host: /(?:^|\.)tiktok\.com$/u,
		kind: "video",
		player: byId(
			/\/video\/(\d+)/u,
			(id) => `https://www.tiktok.com/player/v1/${id}?autoplay=1`,
			TALL,
		),
	},
	{ host: /(?:^|\.)twitch\.tv$/u, kind: "video", player: twitch },
	{
		host: /^(?:classical\.)?music\.apple\.com$/u,
		kind: "sound",
		player: apple("embed.music.apple.com"),
	},
	{ host: /^podcasts\.apple\.com$/u, kind: "sound", player: apple("embed.podcasts.apple.com") },
	{ host: /^open\.spotify\.com$/u, kind: "sound", player: spotify },
	{ host: /(?:^|\.)soundcloud\.com$/u, kind: "sound", player: soundcloud },
	{ host: /^(?:y\.)?music\.163\.com$/u, kind: "sound", player: netease },
	{
		host: /^(?:i\.)?y\.qq\.com$/u,
		kind: "sound",
		player: (url) => {
			const [mid] = inPath(url, /\/songDetail\/(\w+)/u);
			const song = mid ?? url.searchParams.get("songmid");
			return song
				? {
						src: `https://i.y.qq.com/n2/m/outchain/player/index.html?songmid=${encodeURIComponent(song)}&songtype=0`,
						height: 66,
					}
				: undefined;
		},
	},
	{ host: /(?:^|\.)deezer\.com$/u, kind: "sound", player: deezer },
	{ host: /(?:^|\.)tidal\.com$/u, kind: "sound", player: tidal },
	{ host: /(?:^|\.)xiaoyuzhoufm\.com$/u, kind: "sound", name: "小宇宙" },
	{ host: /(?:^|\.)(?:bandcamp|mixcloud|castbox)\.(?:com|fm)$/u, kind: "sound" },
	{
		host: /^(?:www\.)?figma\.com$/u,
		kind: "frame",
		player: (url) =>
			/^\/(?:file|design|proto|board|slides|deck)\//u.test(url.pathname)
				? {
						src: `https://embed.figma.com${url.pathname}?${new URLSearchParams([
							...[...url.searchParams].filter(([key]) => key === "node-id"),
							["embed-host", "share"],
						]).toString()}`,
						ratio: 4 / 3,
					}
				: undefined,
	},
	{
		host: /^codepen\.io$/u,
		kind: "frame",
		player: byId(
			/^\/((?:team\/)?[\w-]+)\/(?:pen|full|details)\/(\w+)/u,
			(user, pen) => `https://codepen.io/${user}/embed/${pen}?default-tab=result`,
			3 / 2,
		),
	},
	{
		host: /^codesandbox\.io$/u,
		kind: "frame",
		player: byId(
			/^\/(?:s|p\/(?:sandbox|devbox))\/([\w-]+)/u,
			(id) => `https://codesandbox.io/embed/${id}`,
			3 / 2,
		),
	},
	{
		host: /^stackblitz\.com$/u,
		kind: "frame",
		player: (url) =>
			/^\/(?:edit|github)\//u.test(url.pathname)
				? { src: `https://stackblitz.com${url.pathname}?embed=1`, ratio: 3 / 2 }
				: undefined,
	},
	{ host: /^(?:maps|www)\.google\.[a-z.]+$/u, kind: "frame", player: maps },
	{ host: /(?:^|\.)(?:x|twitter)\.com$/u, kind: "post" },
	{ host: /^bsky\.app$/u, kind: "post" },
	{ host: /(?:^|\.)threads\.(?:com|net)$/u, kind: "post" },
	{ host: /(?:^|\.)instagram\.com$/u, kind: "post" },
	{ host: /(?:^|\.)weibo\.(?:com|cn)$/u, kind: "post" },
];

const SOUND_FILE = /\.(?:mp3|m4a|aac|ogg|oga|opus|wav|flac)$/iu;
const VIDEO_FILE = /\.(?:mp4|m4v|webm|mov)$/iu;

/** A file the browser plays by itself. */
export function fileOf(url: URL): { kind: LinkKind; player: Player } | undefined {
	const kind = SOUND_FILE.test(url.pathname)
		? "sound"
		: VIDEO_FILE.test(url.pathname)
			? "video"
			: undefined;
	return kind && { kind, player: { src: url.href, file: true } };
}

/** What the address alone says. */
export function knownSite(url: URL): { kind?: LinkKind; player?: Player; name?: string } {
	const site = SITES.find(({ host }) => host.test(url.hostname));
	if (!site) {
		return fileOf(url) ?? {};
	}
	const player = site.player?.(url);
	// A film or a tool that cannot be opened here is a page like any other.
	const staged = site.kind === "video" || site.kind === "frame";
	return { kind: staged && !player ? undefined : site.kind, player, name: site.name };
}

/** The address as somebody pastes it. Only the web: no `javascript:`, no `data:`. */
export function readUrl(pasted: string): URL | undefined {
	const text = pasted.trim();
	const full = /^[a-z][\w+.-]*:/iu.test(text) ? text : `https://${text}`;
	if (!URL.canParse(full)) {
		return undefined;
	}
	// NetEase's own share links keep the address of the song behind a `#`.
	const url = new URL(full.replace("music.163.com/#/", "music.163.com/"));
	return /^https?:$/u.test(url.protocol) && url.hostname.includes(".") ? url : undefined;
}

export const hostName = (url: URL) => url.hostname.replace(/^www\./u, "");
