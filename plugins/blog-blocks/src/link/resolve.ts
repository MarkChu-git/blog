import oembedSites from "oembed-providers/providers.json";

import { decodePage, plain, readFrame, readPage, readQuote, type PageInfo } from "./page";
import { fileOf, hostName, knownSite, placeOf, readUrl } from "./sites";
import type { LinkCover, LinkData, LinkKind, Player } from "./types";

export interface Tools {
	fetch: (url: string, init?: RequestInit) => Promise<Response>;
	/** Takes a picture home. Nothing when it cannot be had. */
	keep: (src: string, name: string) => Promise<LinkCover | undefined>;
	/** The language to ask in. */
	locale?: string;
}

/** The parts of an oEmbed answer in use. Sites are free with the types. */
interface OEmbed {
	type?: string;
	title?: string;
	author_name?: string;
	provider_name?: string;
	thumbnail_url?: string;
	html?: string;
	width?: number | string;
	height?: number | string;
}

const WAIT = 8000;
export const AGENT = "Mozilla/5.0 (compatible; LinkPreview/1.0)";

const get = async (tools: Tools, url: string, accept: string) => {
	const response = await tools.fetch(url, {
		headers: {
			"User-Agent": AGENT,
			"Accept-Language": tools.locale === "zh" ? "zh-CN,zh;q=0.9,en;q=0.8" : "en",
			Accept: accept,
		},
		signal: AbortSignal.timeout(WAIT),
	});
	return response.ok ? response : undefined;
};

/** Whether an address fits one of the list's patterns, where `*` stands for anything. */
function matches(scheme: string, url: string): boolean {
	const [start = "", ...parts] = scheme.toLowerCase().split("*");
	const address = url.toLowerCase();
	const end = parts.pop();
	if (end === undefined) {
		return address === start;
	}
	let at = start.length;
	for (const part of parts) {
		const found = address.indexOf(part, at);
		if (found === -1) {
			return false;
		}
		at = found + part.length;
	}
	return address.startsWith(start) && address.endsWith(end) && at + end.length <= address.length;
}

/** Where the oEmbed list says to ask about an address. */
export function oembedFor(url: URL): string | undefined {
	for (const { endpoints } of oembedSites as {
		endpoints: { url: string; schemes?: string[] }[];
	}[]) {
		const endpoint = endpoints.find(({ schemes }) => schemes?.some((s) => matches(s, url.href)));
		if (endpoint) {
			const ask = new URL(endpoint.url.replace("{format}", "json"));
			ask.searchParams.set("url", url.href);
			ask.searchParams.set("format", "json");
			return ask.href;
		}
	}
	return undefined;
}

/** The answer with its texts readable, and without what is empty. */
function readAnswer(answer: object): OEmbed {
	const texts = new Map<string, unknown>();
	for (const [key, value] of Object.entries(answer) as [string, unknown][]) {
		const read = typeof value === "string" && key !== "html" ? plain(value) : value;
		if (read !== "" && read !== null) {
			texts.set(key, read);
		}
	}
	return Object.fromEntries(texts) as OEmbed;
}

async function askOembed(tools: Tools, address: string | undefined): Promise<OEmbed> {
	if (!address) {
		return {};
	}
	try {
		const response = await get(tools, address, "application/json");
		const answer: unknown = await response?.json();
		return answer && typeof answer === "object" ? readAnswer(answer) : {};
	} catch {
		return {};
	}
}

interface Visit {
	url: URL;
	page?: PageInfo;
	type: string;
}

async function visit(tools: Tools, url: URL): Promise<Visit> {
	try {
		const response = await get(tools, url.href, "text/html,application/xhtml+xml,*/*;q=0.8");
		const type = response?.headers.get("content-type") ?? "";
		const landed = response?.url ? new URL(response.url) : url;
		if (!response || !/html/iu.test(type)) {
			return { url: landed, type };
		}
		return { url: landed, type, page: readPage(decodePage(await response.arrayBuffer(), type)) };
	} catch {
		return { url, type: "" };
	}
}

/** `player.example.com` and `www.example.com` are one house. */
const house = (url: URL) => url.hostname.split(".").slice(-2).join(".");

const secure = (src: string | undefined, base: URL) => {
	const url = src && URL.canParse(src, base.href) ? new URL(src, base) : undefined;
	return url?.protocol === "https:" ? url : undefined;
};

/** The player a site answers with, or names in its head. */
function foundPlayer(answer: OEmbed, page: PageInfo | undefined, base: URL): Player | undefined {
	// Every WordPress blog offers a frame of its own card: ours is better.
	const frame = /wp-embed/u.test(answer.html ?? "") ? undefined : readFrame(answer.html ?? "");
	const src = secure(frame?.src, base);
	const height = Number(answer.height);
	const width = Number(answer.width);
	if (src) {
		return {
			src: src.href,
			...(height > 0 && { height }),
			...(width > 0 && height > 0 && { ratio: width / height }),
		};
	}
	const own = secure(page?.meta.get("twitter:player") ?? page?.meta.get("og:video:url"), base);
	return own && house(own) === house(base) ? { src: own.href, ratio: 16 / 9 } : undefined;
}

const SEPARATOR = /\s+[-–—|·_]+\s+|[|_]+/u;

/** A name without the site's: "Cat - Wikipedia", "晴天 - 周杰伦 - QQ音乐-千万正版…". */
export function withoutSite(title: string, names: string[]): string {
	const ours = names.map((name) => name.toLowerCase()).filter((name) => name.length > 1);
	const isOurs = (part: string) => ours.some((name) => part.toLowerCase().includes(name));
	let rest = title;
	for (let cut = SEPARATOR.exec(rest); cut; cut = SEPARATOR.exec(rest)) {
		// Look at what follows each separator in turn, and stop at the first that names the site.
		const before = title.slice(0, title.length - rest.length + cut.index);
		rest = rest.slice(cut.index + cut[0].length);
		const [next = ""] = rest.split(SEPARATOR);
		if (before.trim() && isOurs(next)) {
			return before.trim();
		}
	}
	return title;
}

const WORDS = { page: 220, post: 900, title: 80 };
const shorten = (text: string, to: number) =>
	text.length > to ? `${text.slice(0, to).trimEnd()}…` : text;

/** Who made a song, from the ways in which sites say it. */
function maker(title: string, about: string): { title: string; author?: string } {
	const sung = /由\s*(.+?)\s*演唱/u.exec(about)?.[1];
	if (sung) {
		return { title, author: sung };
	}
	const [name = title, author] = title.split(/\s+[-–—]\s+/u);
	if (author) {
		return { title: name, author };
	}
	const [first, ...others] = about.split(/ · | - (?=(?:song|album|playlist|podcast)\b)/iu);
	return { title, author: others.length > 0 ? first : undefined };
}

/** What a post says, and who says it. */
function readPost(answer: OEmbed, meta: Map<string, string>) {
	const quote = readQuote(answer.html ?? "");
	const about = meta.get("og:description") ?? meta.get("description") ?? "";
	const named = meta.get("og:title") ?? "";
	// `Name on Instagram: "what it says"` is all that some give.
	const caption = /^(.+?)\s*[:：]\s*["“]([^]+)["”]\.?$/u.exec(named);
	const who = caption?.[1] ?? named;
	const said = caption?.[2] ?? about;
	const day = new Date(meta.get("article:published_time") ?? quote.last);
	return {
		author: (answer.author_name ?? who)
			.replace(/^Instagram 用户\s*/u, "")
			.replace(/\s*(?:\(@|on Instagram|on Threads).*$/u, ""),
		text: shorten(
			(quote.text.length > 1 ? quote.text : said)
				.replaceAll(/\s*(?:pic\.twitter\.com|https?:\/\/t\.co)\/\w+/gu, "")
				.trim(),
			WORDS.post,
		),
		date: Number.isNaN(day.getTime()) ? undefined : day.toISOString(),
	};
}

const KINDS: [RegExp, LinkKind][] = [
	[/^(?:music|audio)/u, "sound"],
	[/^video/u, "video"],
];

/** The kind of a link: what the address says, then what the page calls itself, then what it can do. */
function kindOf(seen: Visit, answer: OEmbed, player: Player | undefined): LinkKind {
	const known = knownSite(seen.url).kind;
	if (known) {
		return known;
	}
	if (/mastodon-embed/u.test(answer.html ?? "")) {
		return "post";
	}
	const type = seen.page?.meta.get("og:type") ?? answer.type ?? "";
	// An article in a frame is no tool: some papers offer a card of their own.
	if (!player || type === "article" || seen.url.pathname === "/") {
		return "page";
	}
	return KINDS.find(([pattern]) => pattern.test(type))?.[1] ?? "frame";
}

function coverOf(kind: LinkKind, answer: OEmbed, meta: Map<string, string>, base: URL) {
	const large = meta.get("og:image") ?? meta.get("twitter:image") ?? meta.get("og:image:url");
	// The picture of a post is the writer's portrait, unless the post has one of its own.
	if (kind === "post" && meta.get("twitter:card") !== "summary_large_image") {
		return;
	}
	// The cover of a record is square, and what a page gives for sharing often is not.
	const src = kind === "sound" ? (answer.thumbnail_url ?? large) : (large ?? answer.thumbnail_url);
	// Some still write http, and answer to https.
	return src && URL.canParse(src, base.href)
		? new URL(src, base).href.replace(/^http:/u, "https:")
		: undefined;
}

/** What a site says when it will not tell: a door, its slogan, or nothing with a letter in it. */
const SAYS_NOTHING = /^[^\p{L}\p{N}]*$|(?:^|[•|-]\s*)(?:log ?in|sign ?in|登录|登入)$|^TikTok - /iu;
const useful = (name: string | undefined) => (name && !SAYS_NOTHING.test(name) ? name : undefined);

interface Found {
	seen: Visit;
	answer: OEmbed;
}

/** Asks the page and the site at once, and the site again when only the page tells where. */
async function lookUp(given: URL, tools: Tools): Promise<Found> {
	const listed = oembedFor(given);
	const [seen, early] = await Promise.all([visit(tools, given), askOembed(tools, listed)]);
	// A short link says nothing until it has led somewhere.
	const late = listed ? undefined : (oembedFor(seen.url) ?? secure(seen.page?.oembed, seen.url));
	return { seen, answer: late ? await askOembed(tools, late.toString()) : early };
}

function nameOf({ seen, answer }: Found): string | undefined {
	const meta = seen.page?.meta;
	// Apple Music answers for a song with the name of its album; only the page has the song.
	return [
		meta?.get("apple:title"),
		answer.title,
		meta?.get("og:title"),
		meta?.get("twitter:title"),
		seen.page?.title,
	].find((name) => useful(name));
}

/** The name of the site, the title and who made it, each without the others in it. */
function wordsFor({ seen, answer }: Found, name: string | undefined, kind: LinkKind) {
	const { url, page } = seen;
	const called = knownSite(url).name ?? answer.provider_name ?? page?.meta.get("og:site_name");
	const [site = ""] = (called ?? hostName(url)).split(SEPARATOR);
	const label = hostName(url).split(".").at(-2) ?? "";
	const file = fileOf(url) ? decodeURIComponent(url.pathname.split("/").pop() ?? site) : site;
	const title = withoutSite(placeOf(url) ?? name ?? file, [site, label]);
	const author = answer.author_name ?? /^\/(@[^/]+)/u.exec(url.pathname)?.[1];
	if (author) {
		const by = ` by ${author}`;
		return { site, title: title.endsWith(by) ? title.slice(0, -by.length) : title, author };
	}
	return { site, ...(kind === "sound" ? maker(title, aboutOf(page)) : { title }) };
}

const aboutOf = (page: PageInfo | undefined) =>
	page?.meta.get("og:description") ?? page?.meta.get("description") ?? "";

/** A page that is only a card has nothing to open. A podcast may at least name its file. */
function playerFor({ seen, answer }: Found, kind: LinkKind, player: Player | undefined) {
	if (kind === "page" || kind === "post") {
		return;
	}
	const audio = kind === "sound" && secure(seen.page?.meta.get("og:audio"), seen.url);
	return (
		player ??
		(audio ? fileOf(audio)?.player : undefined) ??
		foundPlayer(answer, seen.page, seen.url)
	);
}

/**
 * Everything that can be found out about a link: from its address (`sites.ts`), from the site's
 * answer (oEmbed) and from the head of the page (Open Graph). Any of them may fail; `undefined`
 * only when all did, so that it is asked again.
 */
export async function resolveLink(pasted: string, tools: Tools): Promise<LinkData | undefined> {
	const given = readUrl(pasted);
	if (!given) {
		return undefined;
	}
	const found = await lookUp(given, tools);
	const { url, page } = found.seen;
	const name = nameOf(found);
	if (!name && !found.answer.html && !fileOf(url)) {
		return undefined;
	}
	const player = knownSite(url).player ?? foundPlayer(found.answer, page, url);
	const kind = kindOf(found.seen, found.answer, player);
	const meta = page?.meta ?? new Map<string, string>();
	const words = wordsFor(found, name, kind);
	// A post behind a door has only the name of the door.
	const closed = kind === "post" && !found.answer.html && !useful(meta.get("og:title"));
	if (closed || !useful(words.title)) {
		return undefined;
	}
	const text = (kind === "page" && shorten(aboutOf(page), WORDS.page)) || undefined;
	const post = kind === "post" ? readPost(found.answer, meta) : undefined;
	const picture = coverOf(kind, found.answer, meta, url);
	return {
		from: pasted,
		url: url.href,
		kind,
		...words,
		text,
		...post,
		// A post has no title: what it is called by is how it begins.
		...(post?.text && { title: shorten(post.text.replaceAll(/\s+/gu, " "), WORDS.title) }),
		cover: picture ? await tools.keep(picture, `${hostName(url)} ${words.title}`) : undefined,
		player: playerFor(found, kind, player),
	};
}
