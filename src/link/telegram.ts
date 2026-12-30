import { isTag, isText, type AnyNode, type Element } from "domhandler";
import { DomUtils, parseDocument } from "htmlparser2";

import { hasClass } from "../inkstone/nodes";
import { isSigned, sign } from "./signed";

/**
 * A post at Telegram, from its frame for other sites. That frame is not shown here: it paints white
 * behind itself on a dark page when the system is light, and looks like nothing else in a text.
 * What is in it is drawn by src/components/Telegram.astro.
 */
const TAGS = ["b", "i", "u", "s", "code", "pre", "blockquote", "a"] as const;

/** Words with what was done to them: the text itself, or a part of it and how that is set. */
export type Words = string | { as: (typeof TAGS)[number]; href?: string; inside: Words[] };

export interface Shown {
	src: string;
	/** Width divided by height. */
	ratio?: number;
	/** Where it is among several, in parts of a hundred: left, top, width and height. */
	place?: [number, number, number, number];
	isFilm?: boolean;
	/** Which of the films in the post it is. A long one is not given to anybody but the app. */
	film?: number;
}
export interface Preview {
	url: string;
	site?: string;
	title?: string;
	text?: string;
	picture?: Shown;
}
export interface TelegramPost {
	name: string;
	/** The channel, as it is in an address. */
	channel: string;
	face?: string;
	isVerified: boolean;
	shown: Shown[];
	/** The shape of all pictures together. */
	ratio?: number;
	text: Words[];
	preview?: Preview;
	reactions: { sign: string; count: string }[];
	views?: string;
	by?: string;
	day?: Date;
}

/**
 * All that is drawn here. A post with a poll, a file, a voice or hidden words in it stays as
 * Telegram shows it.
 */
const PARTS = new Set(
	`author bubble bubble_logo bubble_tail date footer from_author grouped grouped_layer grouped_wrap
	info link link_preview meta one_media owner_labels owner_name photo photo_wrap reactions text user
	user_photo video video_player video_thumb video_wrap views`.split(/\s+/u),
);
const PREFIX = "tgme_widget_message_";

const attribute = (element: Element | undefined, name: string) =>
	(element && DomUtils.getAttributeValue(element, name)) ?? "";
const classes = (element: Element) => attribute(element, "class").split(/\s+/u);
const all = (name: string, inside: AnyNode[]) =>
	DomUtils.findAll((element) => hasClass(element, name), inside);
const first = (name: string, inside: AnyNode[]) =>
	DomUtils.findOne((element) => hasClass(element, name), inside) ?? undefined;
function said(element: Element | undefined): string | undefined {
	const words = element ? DomUtils.textContent(element).trim() : "";
	return words === "" ? undefined : words;
}

/** `12.5px` of a style, or `60%`, as a number. In the other unit it says something else. */
function measure(
	element: Element | undefined,
	name: string,
	unit: "px" | "%" = "px",
): number | undefined {
	const rule = attribute(element, "style")
		.split(";")
		.map((one) => one.trim())
		.find((one) => one.startsWith(`${name}:`));
	return rule?.endsWith(unit) ? Number(rule.slice(name.length + 1, -unit.length)) : undefined;
}
const pictureOf = (element: Element | undefined) =>
	/background-image:\s*url\(['"]?(https:\/\/[^'")]+)/u.exec(attribute(element, "style"))?.[1];

/** A height is written as the space above, in parts of the width. */
function ratioOf(element: Element | undefined): number | undefined {
	const height = measure(element, "padding-top", "%");
	return height ? 100 / height : undefined;
}

function wordsOf(nodes: AnyNode[]): Words[] {
	return nodes.flatMap((node): Words[] => {
		if (isText(node)) {
			return [node.data];
		}
		if (!isTag(node)) {
			return [];
		}
		if (node.name === "br") {
			return ["\n"];
		}
		// A sign is bold there, for whoever has no picture of it.
		if (hasClass(node, "emoji")) {
			return [DomUtils.textContent(node)];
		}
		const as = TAGS.find((tag) => tag === node.name);
		const inside = wordsOf(node.children);
		const href = attribute(node, "href");
		return as && (as !== "a" || /^https?:\/\//u.test(href))
			? [{ as, inside, ...(as === "a" && { href }) }]
			: inside;
	});
}

function shownIn(page: AnyNode[]): Pick<TelegramPost, "shown" | "ratio"> {
	const layer = first(`${PREFIX}grouped_layer`, page);
	const [width, height] = [measure(layer, "width"), measure(layer, "height")];
	let films = 0;
	const shown = DomUtils.findAll(
		(element) =>
			hasClass(element, `${PREFIX}photo_wrap`) || hasClass(element, `${PREFIX}video_player`),
		page,
	).flatMap((element): Shown[] => {
		const isFilm = hasClass(element, `${PREFIX}video_player`);
		const film = isFilm ? films++ : undefined;
		const src = pictureOf(isFilm ? first(`${PREFIX}video_thumb`, [element]) : element);
		if (!src) {
			return [];
		}
		const part = (name: string, whole: number) => ((measure(element, name) ?? 0) / whole) * 100;
		return [
			{
				src,
				ratio: ratioOf(first(`${PREFIX}${isFilm ? "video_wrap" : "photo"}`, [element])),
				...(width &&
					height && {
						place: [
							part("left", width),
							part("top", height),
							part("width", width),
							part("height", height),
						] as Shown["place"],
					}),
				...(isFilm && { isFilm }),
				...(isFilm && DomUtils.getElementsByTagName("video", element).length > 0 && { film }),
			},
		];
	});
	return { shown, ratio: width && height ? width / height : shown[0]?.ratio };
}

function previewIn(page: AnyNode[]): Preview | undefined {
	const box = first(`${PREFIX}link_preview`, page);
	const url = attribute(box, "href");
	if (!box || !/^https?:\/\//u.test(url)) {
		return undefined;
	}
	const picture = first("link_preview_image", [box]) ?? first("link_preview_right_image", [box]);
	const src = pictureOf(picture);
	return {
		url,
		site: said(first("link_preview_site_name", [box])),
		title: said(first("link_preview_title", [box])),
		text: said(first("link_preview_description", [box])),
		picture: src ? { src, ratio: ratioOf(picture) } : undefined,
	};
}

/** What the frame says, or nothing if something in it is not drawn here. */
export function readTelegram(html: string): Omit<TelegramPost, "channel"> | undefined {
	const page = parseDocument(html).children;
	const bubble = first(`${PREFIX}bubble`, page);
	const name = said(first(`${PREFIX}owner_name`, page));
	const isKnown =
		bubble &&
		DomUtils.findAll(isTag, bubble.children)
			.flatMap(classes)
			.every((one) => !one.startsWith(PREFIX) || PARTS.has(one.slice(PREFIX.length)));
	const hides = DomUtils.getElementsByTagName("tg-spoiler", page).length > 0;
	if (!name || !isKnown || hides) {
		return undefined;
	}
	const text = first(`${PREFIX}text`, page);
	const faces = DomUtils.getElementsByTagName("img", first(`${PREFIX}user_photo`, page) ?? []);
	const time = DomUtils.getElementsByTagName("time", first(`${PREFIX}date`, page) ?? []);
	const day = new Date(attribute(time.at(0), "datetime"));
	const post = {
		name,
		face: faces.at(0)?.attribs.src,
		isVerified: first("verified-icon", page) !== undefined,
		...shownIn(page),
		text: text ? wordsOf(text.children) : [],
		preview: previewIn(page),
		reactions: all("tgme_reaction", page).flatMap((element) => {
			const isPaid = hasClass(element, "tgme_reaction_paid");
			const mark = isPaid ? "⭐" : said(first("emoji", [element]));
			const count = said(element)?.replace(mark ?? "", "");
			// A sign that somebody drew is only known by a number.
			return mark && count ? [{ sign: mark, count }] : [];
		}),
		views: said(first(`${PREFIX}views`, page)),
		by: said(first(`${PREFIX}from_author`, page)),
		day: Number.isNaN(day.getTime()) ? undefined : day,
	};
	return post.text.length > 0 || post.shown.length > 0 ? post : undefined;
}

/** The parts of an address there: whose it is, and which one. */
const POST = /^https:\/\/(?:t|telegram)\.me\/(?:s\/)?(\w{4,})\/(\d+)/u;

/** How often a post was seen may be some hours old. */
const KEPT = { cf: { cacheEverything: true, cacheTtlByStatus: { "200-299": 21_600 } } };
/** Where the file of a film is may not: the frame that is kept for the page is passed over. */
const NEW = { cache: "no-store" } as const;

async function ask(url: string, how: typeof KEPT | typeof NEW): Promise<string | undefined> {
	const [, channel, id] = POST.exec(url) ?? [];
	if (!channel || !id) {
		return undefined;
	}
	try {
		const response = await fetch(`https://t.me/${channel}/${id}?embed=1`, {
			...how,
			signal: AbortSignal.timeout(2500),
		});
		if (!response.ok) {
			return undefined;
		}
		return await response.text();
	} catch {
		// Too slow, or not to be reached: there is what Inkstone has kept, and Telegram's own frame.
		return undefined;
	}
}

export async function telegramPost(url: string): Promise<TelegramPost | undefined> {
	const html = await ask(url, KEPT);
	const post = html ? readTelegram(html) : undefined;
	const [, channel = ""] = POST.exec(url) ?? [];
	return post && { ...post, channel };
}

const FILM = "film at Telegram";

/** Where a film of a post is on this site (src/pages/embed/film.ts). */
export const filmAddress = async (url: string, film: number): Promise<string> =>
	`/embed/film?${new URLSearchParams({ url, film: String(film), sign: await sign(FILM, url) }).toString()}`;

/** Its file, whose address at Telegram is only good for a while, so it is asked for anew. */
export async function filmAsked(asked: URLSearchParams): Promise<string | undefined> {
	const url = asked.get("url") ?? "";
	const html = (await isSigned(FILM, url, asked.get("sign"))) ? await ask(url, NEW) : undefined;
	const player = html
		? all(`${PREFIX}video_player`, parseDocument(html).children)[Number(asked.get("film"))]
		: undefined;
	const films = player ? DomUtils.getElementsByTagName("video", player) : [];
	const src = attribute(films.at(0), "src");
	return /^https:\/\/[\w-]+\.telesco\.pe\//u.test(src) ? src : undefined;
}
