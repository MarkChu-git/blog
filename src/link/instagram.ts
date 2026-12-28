import { isTag, isText, type AnyNode } from "domhandler";
import { DomUtils, parseDocument } from "htmlparser2";

import { hasClass } from "../inkstone/nodes";
import type { LinkData } from "./types";

/**
 * A post at Instagram as the site and the app show it (src/components/Instagram.astro). Its frame
 * for other sites is an older and always white one, but what is in it is all there is of a post:
 * who, where, every picture, and what was counted. Where it does not answer there is what the card
 * of Inkstone has kept, which is less.
 */
export interface Photo {
	src: string;
	/** Width divided by height, if it is known before the picture is there. */
	ratio?: number;
	isFilm: boolean;
}
export interface InstagramPost {
	user: string;
	face?: string;
	isVerified: boolean;
	place?: string;
	photos: Photo[];
	likes?: number;
	comments?: number;
	text: string;
	day?: Date;
}

/** The pictures come and go within days, so an answer is kept for one. */
const KEPT = { cf: { cacheEverything: true, cacheTtlByStatus: { "200-299": 86_400 } } };

/** Something counted, as it is written: `6,764`, `4.3M`. */
function count(words = ""): number | undefined {
	const [, digits, unit = ""] = /([\d.,]*\d)\s?([KMB]?)/u.exec(words) ?? [];
	const times = { K: 1e3, M: 1e6, B: 1e9 }[unit];
	return digits ? Math.round(Number(digits.replaceAll(",", "")) * (times ?? 1)) : undefined;
}

/** What Instagram says of a post to whoever makes a card of it. */
function fromWords(link: LinkData): Partial<InstagramPost> {
	const { said = "", text, cover } = link;
	const [, likes, comments, user, day] =
		/^([\d.,KMB]+) likes?, ([\d.,KMB]+) comments? - ([\w.]+) on (\w+ \d+, \d{4})/u.exec(said) ?? [];
	return {
		user,
		likes: count(likes),
		comments: count(comments),
		day: day ? new Date(`${day} UTC`) : undefined,
		text,
		photos: cover ? [{ src: cover, isFilm: /\/(?:reel|tv)\//u.test(link.url) }] : undefined,
	};
}

interface Media {
	is_video?: boolean;
	display_url: string;
	dimensions?: { width: number; height: number };
}
interface Shared extends Media {
	edge_media_to_comment?: { count: number };
	edge_sidecar_to_children?: { edges: { node: Media }[] };
}

const photoOf = ({ display_url: src, dimensions, is_video: isFilm = false }: Media): Photo => ({
	src,
	isFilm,
	ratio: dimensions && dimensions.width / dimensions.height,
});

/** What is beside the frame for its own script. Only a post of several pictures has it for sure. */
function sharedIn(html: string): Shared | undefined {
	const [, written] = /"contextJSON":("(?:[^"\\]|\\.)*")/u.exec(html) ?? [];
	if (!written) {
		return undefined;
	}
	const context = JSON.parse(JSON.parse(written) as string) as {
		gql_data?: { shortcode_media?: Shared };
	};
	return context.gql_data?.shortcode_media;
}

/** Text with its lines, without what else is in that element. */
function linesOf(node: AnyNode): string {
	if (isText(node)) {
		return node.data;
	}
	if (!isTag(node) || hasClass(node, "CaptionUsername") || hasClass(node, "CaptionComments")) {
		return "";
	}
	return node.name === "br" ? "\n" : node.children.map(linesOf).join("");
}

function fromEmbed(html: string): Partial<InstagramPost> {
	const page = parseDocument(html).children;
	const part = (name: string) =>
		DomUtils.findOne((element) => hasClass(element, name), page) ?? undefined;
	const words = (name: string) => {
		const found = part(name);
		return found && DomUtils.textContent(found).trim();
	};
	const user = words("UsernameText");
	// A post that is gone or not for everybody has a frame that says so.
	if (!user) {
		return {};
	}
	const shared = sharedIn(html);
	const face = DomUtils.getElementsByTagName("img", part("Avatar") ?? [], true, 1).at(0);
	const picture = part("EmbeddedMediaImage")?.attribs.src;
	const only = picture
		? [{ src: picture, isFilm: part("Embed")?.attribs["data-media-type"] === "GraphVideo" }]
		: undefined;
	const caption = part("Caption")?.children ?? [];
	return {
		user,
		face: face?.attribs.src,
		isVerified: part("VerifiedSprite") !== undefined,
		place: words("Location"),
		photos: shared
			? (shared.edge_sidecar_to_children?.edges.map(({ node }) => node) ?? [shared]).map(photoOf)
			: only,
		likes: count(words("SocialProof")),
		comments: shared?.edge_media_to_comment?.count ?? count(words("CaptionComments")),
		text: caption.map(linesOf).join("").trim(),
	};
}

async function ask(url: string): Promise<Partial<InstagramPost>> {
	const [address] = /^https:\/\/[^/]+(?:\/[\w.]+)?\/(?:p|reel|tv)\/[\w-]+/u.exec(url) ?? [];
	try {
		const response = await fetch(`${address ?? url}/embed/captioned/`, {
			...KEPT,
			// Without a name it sends whoever asks away, as an old browser.
			headers: { "User-Agent": "Mozilla/5.0 (compatible)" },
			signal: AbortSignal.timeout(2500),
		});
		if (!response.ok) {
			return {};
		}
		return fromEmbed(await response.text());
	} catch {
		// Too slow, or not for a server: there is what Inkstone has kept.
		return {};
	}
}

/** All that is known of a post, or nothing if that is too little to show it. */
export async function instagramPost(link: LinkData): Promise<InstagramPost | undefined> {
	const [kept, asked] = [fromWords(link), await ask(link.url)];
	const user = asked.user ?? kept.user;
	const photos = asked.photos ?? kept.photos;
	return user && photos
		? {
				...asked,
				user,
				photos,
				isVerified: asked.isVerified ?? false,
				likes: asked.likes ?? kept.likes,
				comments: asked.comments ?? kept.comments,
				text: asked.text ?? kept.text ?? "",
				day: kept.day,
			}
		: undefined;
}

/** A caption in pieces: names and tags are links there. */
export function piecesOf(text: string): { text: string; href?: string }[] {
	return text
		.split(/(?<![\w@#])([@#][\p{L}\p{N}_](?:[\p{L}\p{N}_.]*[\p{L}\p{N}_])?)/u)
		.map((piece, place) => {
			if (place % 2 === 0) {
				return { text: piece };
			}
			const name = encodeURIComponent(piece.slice(1));
			const path = piece.startsWith("@") ? name : `explore/tags/${name}`;
			return { text: piece, href: `https://www.instagram.com/${path}/` };
		});
}
