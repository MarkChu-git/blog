import { netease } from "./netease";
import type { LinkKind, Player } from "./types";

/**
 * The sites whose player can be told from the address alone. Most of the web is not in here and
 * need not be: Inkstone asks a page what it says of itself when it makes the card. A link to one of
 * these is more than a card made here: it is the one that site makes for others, or a film behind
 * its picture.
 */
interface Site {
	host: RegExp;
	/** Only what is there, where a host has more than one thing. */
	path?: RegExp;
	kind: LinkKind;
	/** What it is called, where its address is no name. */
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
	const start = seconds(url.searchParams.get("t") ?? url.searchParams.get("start"));
	if (start) {
		src.searchParams.set("start", String(start));
	}
	if (list) {
		src.searchParams.set("list", list);
	}
	return { src: src.href, starts: "autoplay=1", ratio: form === "shorts" ? TALL : WIDE };
}

function bilibili(url: URL): Player | undefined {
	const [bvid, aid] = inPath(url, /^\/video\/(?:(BV\w+)|av(\d+))/iu);
	if (!bvid && !aid) {
		return undefined;
	}
	const page = url.searchParams.get("p") ?? "1";
	const id = bvid ? `bvid=${bvid}` : `aid=${aid}`;
	return {
		src: `https://player.bilibili.com/player.html?isOutside=true&${id}&p=${encodeURIComponent(page)}&autoplay=0`,
		starts: "autoplay=1",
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
		const isOne = !!one || /\/song\//u.test(url.pathname);
		return {
			src: src.href,
			// A whole podcast is a wide picture of it, and an album has its songs under each other.
			...(host.includes("podcasts") && !isOne ? { ratio: WIDE } : { height: isOne ? 175 : 450 }),
			keeps: true,
		};
	};
}

function spotify(url: URL): Player | undefined {
	const [what, id] = inPath(url, /\/(track|album|playlist|artist|episode|show)\/(\w+)/u);
	return id
		? {
				src: `https://open.spotify.com/embed/${what}/${id}`,
				// Lower than this, the list of its songs is cut.
				height: what === "track" || what === "episode" ? 152 : 352,
				whole: true,
			}
		: undefined;
}

function soundcloud(url: URL): Player | undefined {
	// Its own frame says inside of the address what it plays.
	const page = url.hostname.startsWith("w.")
		? url.searchParams.get("url")
		: /^\/[\w-]+\/[\w-]+/u.test(url.pathname) && `https://soundcloud.com${url.pathname}`;
	if (!page) {
		return undefined;
	}
	const src = new URL("https://w.soundcloud.com/player/");
	src.searchParams.set("url", page);
	for (const part of ["show_artwork", "show_comments", "show_teaser", "buying", "download"]) {
		src.searchParams.set(part, "false");
	}
	return { src: src.href, starts: "auto_play=true", height: 120, light: true };
}

function deezer(url: URL): Player | undefined {
	const [what, id] = inPath(url, /\/(track|album|playlist|artist|show|episode)\/(\d+)/u);
	return id
		? {
				src: `https://widget.deezer.com/widget/dark/${what}/${id}?tracklist=false`,
				whole: true,
				starts: "autoplay=true",
				height: 152,
			}
		: undefined;
}

function tidal(url: URL): Player | undefined {
	const [what, id] = inPath(url, /\/(track|album|playlist)\/([\w-]+)/u);
	return id
		? { src: `https://embed.tidal.com/${what}s/${id}`, height: 120, whole: true }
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
			src: `https://clips.twitch.tv/embed?clip=${clip}&parent={host}&autoplay=false`,
			starts: "autoplay=true",
			ratio: WIDE,
		};
	}
	const [channel] = inPath(url, /^\/(\w+)\/?$/u);
	const what = video ? `video=${video}` : channel && `channel=${channel}`;
	return what
		? {
				src: `https://player.twitch.tv/?${what}&parent={host}&autoplay=false`,
				starts: "autoplay=true",
				ratio: WIDE,
			}
		: undefined;
}

/** The place in the address of a map: the page itself is always called Google Maps. */
export function placeOf(url: URL): string | undefined {
	const [place] = inPath(url, /\/maps\/(?:place|search)\/([^/@]+)/u);
	return place && decodeURIComponent(place.replaceAll("+", " "));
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
	return { src: `https://maps.google.com/maps?${search}`, ratio: 3 / 2, turns: true };
}

/** A player whose address is the page's with an id put into another one. */
const byId =
	(
		pattern: RegExp,
		src: (id: string, rest: string) => string,
		size: number | Omit<Player, "src">,
	) =>
	(url: URL): Player | undefined => {
		const [id, rest = ""] = inPath(url, pattern);
		return id
			? { src: src(id, rest), ...(typeof size === "number" ? { ratio: size } : size) }
			: undefined;
	};

/** One that begins to play when it is opened by a key of ours. */
const film = (ratio: number, starts = "autoplay=1") => ({ ratio, starts });

/** A post says how tall it is once it is there (src/scripts/posts.ts). */
const post = (
	pattern: RegExp,
	src: (id: string, rest: string) => string,
	more: Pick<Player, "here" | "light"> = {},
) => byId(pattern, src, { grows: true, ...more });

const SITES: Site[] = [
	{
		host: /(?:^|\.)(?:youtube(?:-nocookie)?\.com|youtu\.be)$/u,
		kind: "video",
		name: "YouTube",
		player: youtube,
	},
	{ host: /(?:^|\.)bilibili\.com$/u, kind: "video", name: "Bilibili", player: bilibili },
	{
		host: /(?:^|\.)vimeo\.com$/u,
		kind: "video",
		name: "Vimeo",
		player: byId(
			/^\/(?:video\/)?(\d+)(?:\/(\w+))?/u,
			(id, hash) => `https://player.vimeo.com/video/${id}?dnt=1${hash ? `&h=${hash}` : ""}`,
			film(WIDE),
		),
	},
	{
		host: /^v\.qq\.com$/u,
		kind: "video",
		name: "腾讯视频",
		player: byId(
			/\/x\/(?:page|cover\/\w+)\/(\w+)\.html/u,
			(id) => `https://v.qq.com/txp/iframe/player.html?vid=${id}`,
			film(WIDE),
		),
	},
	{
		host: /(?:^|\.)youku\.com$/u,
		kind: "video",
		name: "优酷",
		player: byId(/\/id_([\w=]+)/u, (id) => `https://player.youku.com/embed/${id}`, WIDE),
	},
	{
		host: /(?:^|\.)douyin\.com$/u,
		kind: "video",
		name: "抖音",
		player: byId(
			/\/video\/(\d+)/u,
			(id) => `https://open.douyin.com/player/video?vid=${id}`,
			film(TALL),
		),
	},
	{
		host: /(?:^|\.)tiktok\.com$/u,
		kind: "video",
		name: "TikTok",
		player: byId(/\/video\/(\d+)/u, (id) => `https://www.tiktok.com/player/v1/${id}`, film(TALL)),
	},
	{ host: /(?:^|\.)twitch\.tv$/u, kind: "video", name: "Twitch", player: twitch },
	{
		host: /(?:^|\.)loom\.com$/u,
		kind: "video",
		name: "Loom",
		player: byId(
			/^\/(?:share|embed)\/(\w+)/u,
			(id) => `https://www.loom.com/embed/${id}`,
			film(WIDE),
		),
	},
	{
		host: /(?:^|\.)ted\.com$/u,
		kind: "video",
		name: "TED",
		player: byId(/^\/talks\/(\w+)/u, (id) => `https://embed.ted.com/talks/${id}`, WIDE),
	},
	{
		host: /^streamable\.com$/u,
		kind: "video",
		player: byId(/^\/(?:e\/)?(\w+)$/u, (id) => `https://streamable.com/e/${id}`, film(WIDE)),
	},
	{
		host: /(?:^|\.)nicovideo\.jp$|^nico\.ms$/u,
		kind: "video",
		name: "ニコニコ動画",
		player: byId(
			/\/((?:sm|nm|so)?\d+)$/u,
			(id) => `https://embed.nicovideo.jp/watch/${id}`,
			film(WIDE),
		),
	},
	{
		host: /^(?:classical\.)?music\.apple\.com$/u,
		kind: "sound",
		name: "Apple Music",
		player: apple("embed.music.apple.com"),
	},
	{
		host: /^podcasts\.apple\.com$/u,
		kind: "sound",
		name: "Apple Podcasts",
		player: apple("embed.podcasts.apple.com"),
	},
	{ host: /^open\.spotify\.com$/u, kind: "sound", name: "Spotify", player: spotify },
	{ host: /(?:^|\.)soundcloud\.com$/u, kind: "sound", name: "SoundCloud", player: soundcloud },
	{
		host: /^(?:y\.)?music\.163\.com$/u,
		kind: "sound",
		name: "网易云音乐",
		player: netease,
	},
	// Its player for other sites is an old one that played nothing when it was tried from outside of
	// China, and said so only when it was pressed. So a song there is a CD that leads to it.
	{ host: /^(?:i\.)?y\.qq\.com$/u, kind: "sound", name: "QQ音乐" },
	{ host: /(?:^|\.)deezer\.com$/u, kind: "sound", name: "Deezer", player: deezer },
	{ host: /(?:^|\.)tidal\.com$/u, kind: "sound", name: "TIDAL", player: tidal },
	{ host: /(?:^|\.)xiaoyuzhoufm\.com$/u, kind: "sound", name: "小宇宙" },
	{
		host: /(?:^|\.)mixcloud\.com$/u,
		kind: "sound",
		name: "Mixcloud",
		player: byId(
			/^(\/[\w-]+\/(?!uploads|favorites|listens|playlists|stream)[^/]+)\/?$/u,
			(show) =>
				`https://player-widget.mixcloud.com/widget/iframe/?hide_cover=1&feed=${encodeURIComponent(`${show}/`)}`,
			{ height: 120, starts: "autoplay=1", whole: true },
		),
	},
	{ host: /(?:^|\.)(?:bandcamp|castbox)\.(?:com|fm)$/u, kind: "sound" },
	{
		host: /^(?:www\.)?figma\.com$/u,
		kind: "frame",
		name: "Figma",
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
		name: "CodePen",
		player: byId(
			/^\/((?:team\/)?[\w-]+)\/(?:pen|full|details)\/(\w+)/u,
			(user, pen) => `https://codepen.io/${user}/embed/${pen}?default-tab=result`,
			3 / 2,
		),
	},
	{
		host: /^codesandbox\.io$/u,
		kind: "frame",
		name: "CodeSandbox",
		player: byId(
			/^\/(?:s|p\/(?:sandbox|devbox))\/([\w-]+)/u,
			(id) => `https://codesandbox.io/embed/${id}`,
			3 / 2,
		),
	},
	{
		host: /^stackblitz\.com$/u,
		kind: "frame",
		name: "StackBlitz",
		player: (url) =>
			/^\/(?:edit|github)\//u.test(url.pathname)
				? { src: `https://stackblitz.com${url.pathname}?embed=1`, ratio: 3 / 2 }
				: undefined,
	},
	{
		host: /(?:^|\.)sketchfab\.com$/u,
		kind: "frame",
		name: "Sketchfab",
		player: byId(
			/\/(?:3d-models\/(?:[\w-]+-)?|models\/)([\da-zA-Z]{32,40})/u,
			(id) => `https://sketchfab.com/models/${id}/embed`,
			{ ratio: WIDE, starts: "autostart=1" },
		),
	},
	{
		host: /(?:^|\.)desmos\.com$/u,
		kind: "frame",
		name: "Desmos",
		player: byId(
			/^\/(calculator|geometry|3d)\/(\w+)/u,
			(what, id) => `https://www.desmos.com/${what}/${id}?embed`,
			{ ratio: 3 / 2, turns: true },
		),
	},
	{
		host: /^store\.steampowered\.com$/u,
		kind: "game",
		name: "Steam",
	},
	{ host: /^maps\.google\.[a-z.]+$/u, kind: "frame", name: "Google Maps", player: maps },
	{
		host: /^www\.google\.[a-z.]+$/u,
		path: /^\/maps(?:\/|$)/u,
		kind: "frame",
		name: "Google Maps",
		player: maps,
	},
	{
		host: /(?:^|\.)(?:x|twitter)\.com$/u,
		kind: "post",
		name: "X",
		player: post(
			/\/status(?:es)?\/(\d+)/u,
			(id) => `https://platform.twitter.com/embed/Tweet.html?id=${id}&dnt=true&theme={theme}`,
		),
	},
	{
		host: /^bsky\.app$/u,
		kind: "post",
		name: "Bluesky",
		player: post(/^\/profile\/([^/]+)\/post\/(\w+)$/u, () => "", { here: true }),
	},
	{
		host: /(?:^|\.)threads\.(?:com|net)$/u,
		kind: "post",
		name: "Threads",
		player: post(
			/^\/(@[\w.]+)\/post\/([\w-]+)/u,
			(who, id) => `https://www.threads.com/${who}/post/${id}/embed`,
			{ light: true },
		),
	},
	{
		host: /(?:^|\.)instagram\.com$/u,
		kind: "post",
		name: "Instagram",
		player: post(
			/\/(p|reel|tv)\/([\w-]+)/u,
			(what, id) => `https://www.instagram.com/${what}/${id}/embed/captioned/`,
			{ light: true },
		),
	},
	{
		host: /^(?:t|telegram)\.me$/u,
		kind: "post",
		name: "Telegram",
		player: post(
			/^\/(?:s\/)?(\w{4,})\/(\d+)$/u,
			(who, id) => `https://t.me/${who}/${id}?embed=1&dark={dark}`,
		),
	},
	{
		host: /(?:^|\.)reddit\.com$/u,
		kind: "post",
		name: "Reddit",
		player: post(
			// A post, or what somebody said to it.
			/^(\/r\/\w+\/comments\/\w+(?:\/[^/]*\/\w+|\/[^/]+)?)/u,
			(page) => `https://embed.reddit.com${page}/?embed=true&theme={theme}`,
		),
	},
	{ host: /(?:^|\.)weibo\.(?:com|cn)$/u, kind: "post" },
];

/** Mastodon is on many hosts, and its posts have the same address on all of them. */
const mastodon = post(/^\/(@[\w.]+(?:@[\w.-]+)?)\/(\d{1,20})$/u, () => "", { here: true });

const SOUND_FILE = /\.(?:mp3|m4a|aac|ogg|oga|opus|wav|flac)$/iu;
const VIDEO_FILE = /\.(?:mp4|m4v|webm|mov)$/iu;

/** A file the browser plays by itself. */
function fileOf(url: URL): { kind: LinkKind; player: Player } | undefined {
	const kind = SOUND_FILE.test(url.pathname)
		? "sound"
		: VIDEO_FILE.test(url.pathname)
			? "video"
			: undefined;
	return kind && { kind, player: { src: url.href, file: true } };
}

/** What the address alone says. */
export function knownSite(url: URL): { kind?: LinkKind; player?: Player; name?: string } {
	const site = SITES.find(
		({ host, path }) => host.test(url.hostname) && (path?.test(url.pathname) ?? true),
	);
	if (!site) {
		const toot = mastodon(url);
		return toot ? { kind: "post", player: toot } : (fileOf(url) ?? {});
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
