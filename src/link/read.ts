import type { Element } from "domhandler";
import { DomUtils } from "htmlparser2";

import { within } from "../inkstone/nodes";
import { neteasePage } from "./netease";
import { hostName, knownSite, placeOf, readUrl } from "./sites";
import type { LinkData, LinkKind } from "./types";

function wordsIn(element: Element | null): string | undefined {
	const words = element ? DomUtils.textContent(element).trim() : "";
	return words === "" ? undefined : words;
}

/** Whose post it is, in the name of its page: `Ada on Threads`, `Ada (@ada@social.example)`. */
const WHO = [/^(.+?) on (?:Instagram|Threads)\b/u, /^(.+?) \(@[\w.@-]+\)/u];

/** A link card of Inkstone, which asked the other site when it was made: a page never has to. */
export function fromCard(card: Element): LinkData | undefined {
	const url = readUrl(within(card, "kg-bookmark-container")?.attribs.href ?? "");
	if (!url) {
		return undefined;
	}
	const { kind, player, name } = knownSite(url);
	const words = (part: string) => wordsIn(within(card, `kg-bookmark-${part}`));
	const picture = within(card, "kg-bookmark-thumbnail");
	const cover = picture && DomUtils.findOne(({ name: tag }) => tag === "img", picture.children);
	const title = words("title") ?? placeOf(url) ?? hostName(url);
	const said = words("description");
	// Instagram counts the likes before it says what somebody wrote.
	const text = /^[\d.,KMB]+ likes?, .+?: "(.+)"\.?$/su.exec(said ?? "")?.[1] ?? said;
	return {
		url: url.href,
		// A post without its words is nothing to quote.
		kind: kind === undefined || (kind === "post" && !text) ? "page" : kind,
		site: name ?? words("author") ?? hostName(url),
		title,
		author: words("publisher") ?? WHO.map((form) => form.exec(title)?.[1]).find(Boolean),
		text,
		said,
		cover: cover?.attribs.src,
		player,
	};
}

/**
 * A song by its number at Apple Music, which Inkstone writes as a small link. It has asked for the
 * name of it, and where it was not told there is only that of the shop: the player knows it
 * anyway.
 */
export function fromSong(block: Element): LinkData | undefined {
	const named = (name: string) => DomUtils.findOne(({ name: tag }) => tag === name, block.children);
	const url = readUrl(named("a")?.attribs.href ?? "");
	const { name, player } = url ? knownSite(url) : {};
	if (!url || !player || !name) {
		return undefined;
	}
	return {
		url: url.href,
		kind: "sound",
		site: name,
		title: wordsIn(named("b")) ?? name,
		author: wordsIn(named("small")),
		cover: named("img")?.attribs.src,
		player,
	};
}

/** The hosts that only play something, and what that is. */
const PLAYERS: [RegExp, LinkKind][] = [
	[/(?:^|\.)(?:spotify|soundcloud|deezer|tidal|mixcloud|music\.163|y\.qq)\.com$/u, "sound"],
	[/(?:^|\.)(?:vimeo|bilibili|v\.qq|youku|tiktok|douyin|dailymotion)\.com$/u, "video"],
	[/(?:^|\.)twitch\.tv$/u, "video"],
];

/** What a player of YouTube shows: a film, whose picture has the same name, or a list of them. */
function filmOf({ hostname, pathname, searchParams }: URL): { film?: string; page?: URL } {
	const name = /(?:^|\.)youtube(?:-nocookie)?\.com$/u.test(hostname)
		? /^\/embed\/([\w-]{6,})/u.exec(pathname)?.[1]
		: undefined;
	if (!name) {
		return {};
	}
	const list = searchParams.get("list");
	const start = searchParams.get("start");
	const film = name === "videoseries" ? undefined : name;
	const page = new URL(`https://www.youtube.com/${film ? "watch" : "playlist"}`);
	for (const [key, value] of Object.entries({ v: film, list, t: start })) {
		if (value) {
			page.searchParams.set(key, value);
		}
	}
	return { film, page };
}

/** The page of what a player plays, for those whose address has it inside. */
const PAGES: [RegExp, string][] = [
	[/^(https:\/\/)embed\.(?=(?:music|podcasts)\.apple\.com\/)/u, "$1"],
	[/^(https:\/\/open\.spotify\.com)\/embed(?=\/)/u, "$1"],
	[/^https:\/\/widget\.deezer\.com\/widget\/\w+\/(\w+\/\d+).*/u, "https://www.deezer.com/$1"],
	[/^https:\/\/embed\.tidal\.com\/(\w+)s\//u, "https://tidal.com/$1/"],
	[
		/^https:\/\/store\.steampowered\.com\/widget\/(\d+).*/u,
		"https://store.steampowered.com/app/$1/",
	],
];

const MIXCLOUD = "https://www.mixcloud.com";

function pageOf(url: URL): URL {
	if (url.hostname === "player-widget.mixcloud.com") {
		// Whoever wrote the address may have put anything there, another site or no address at all.
		const feed = url.searchParams.get("feed") ?? "";
		const show = feed && URL.canParse(feed, MIXCLOUD) ? new URL(feed, MIXCLOUD) : undefined;
		return show?.origin === MIXCLOUD ? show : url;
	}
	const [from, to] = PAGES.find(([address]) => address.test(url.href)) ?? ["", ""];
	return new URL(url.href.replace(from, to));
}

/** How large the frame is said to be: in pixels for a player of sound, else as a shape. */
function sizeOf({ attribs: { style = "", height = "" } }: Element) {
	const shape = /aspect-ratio:\s*([\d.]+)(?:\s*\/\s*([\d.]+))?/u.exec(style);
	const pixels = /(?:^|;)\s*height:\s*(\d+)px/u.exec(style)?.[1] ?? /^\d+$/u.exec(height)?.[0];
	return {
		ratio: shape ? Number(shape[1]) / Number(shape.at(2) ?? 1) : undefined,
		height: pixels ? Number(pixels) : undefined,
	};
}

/** Something of another site in a frame. */
export function fromFrame(card: Element): LinkData | undefined {
	const frame = DomUtils.findOne(({ name }) => name === "iframe", card.children);
	const url = readUrl(frame?.attribs.src ?? "");
	// Other players come from the web, encrypted, or not at all.
	if (!frame || url?.protocol !== "https:") {
		return undefined;
	}
	const { film, page = neteasePage(url) ?? pageOf(url) } = filmOf(url);
	const known = knownSite(page);
	const { ratio, height } = sizeOf(frame);
	const caption = DomUtils.findOne(({ name }) => name === "figcaption", card.children);
	return {
		url: page.href,
		kind: known.kind ?? PLAYERS.find(([host]) => host.test(url.hostname))?.[1] ?? "frame",
		site: known.name ?? hostName(page),
		title: wordsIn(caption) ?? (frame.attribs.title || hostName(url)),
		cover: film && `https://i.ytimg.com/vi/${film}/hqdefault.jpg`,
		player: known.player
			? { ...known.player, ratio: ratio ?? known.player.ratio }
			: { src: url.href, ratio, height },
	};
}
