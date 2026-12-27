/**
 * A thought can be anything the editor can write: a line, a paragraph, a quotation, a picture, a
 * piece of code. This reads from the text how it should look, and prepares it for the lens on the
 * home page, where it comes into focus word by word.
 */
import { isTag, isText, type ChildNode, type Element } from "domhandler";
import { escapeText } from "entities";
import { DomUtils } from "htmlparser2";

import type { Locale } from "../i18n/locale";
import { htmlOf, parse, piecesOf, plainText, replaceWith } from "../inkstone/html";
import { isNamed } from "../inkstone/nodes";

export type ThoughtLook = "line" | "text" | "quote" | "picture" | "code" | "link";

/** How much room a text takes: a Chinese character is as wide as two letters. */
const roomOf = (text: string) => text.length + (text.match(/\p{Script=Han}/gu)?.length ?? 0);

/** What fits into the lens: more than this is for the notes' own page. A list counts as one block. */
const ROOM = 420;
const BLOCKS = 3;
const CODE_LINES = 8;
/** Up to here a text is one line of thought and set large. */
const LINE = 170;
/** More pieces than this and a text costs more to draw than it shows. */
const PIECES = 24;

/** What a block is, as the lens sees it. */
function kindOf(block: ChildNode): "words" | "list" | "picture" | "code" | "link" | "other" {
	if (isNamed(block, "ul", "ol")) {
		return "list";
	}
	const piece = piecesOf([block]).at(0);
	if (piece?.kind === "code" || piece?.kind === "link") {
		return piece.kind;
	}
	if (isTag(block) && DomUtils.findOne(({ name }) => name === "img", [block])) {
		return "picture";
	}
	return isNamed(block, "p", "blockquote", "h2", "h3", "h4") ? "words" : "other";
}

export function lookOf(html: string): ThoughtLook {
	const blocks = parse(html);
	const kinds = new Set(blocks.map(kindOf));
	const strong = (["picture", "code", "link"] as const).find((kind) => kinds.has(kind));
	if (strong) {
		return strong;
	}
	if (isNamed(blocks.at(0), "blockquote")) {
		return "quote";
	}
	const isPlain = blocks.every((block) => isNamed(block, "p"));
	return isPlain && roomOf(plainText(blocks)) <= LINE ? "line" : "text";
}

/**
 * A text cut into its words, Chinese ones too (the platform knows where they end), each with the
 * punctuation and the space after it. Joined again they are the text.
 */
export function wordsOf(text: string, locale: Locale): string[] {
	const words: string[] = [];
	const segments = new Intl.Segmenter(locale, { granularity: "word" }).segment(text);
	for (const { segment, isWordLike } of segments) {
		const last = words.pop();
		if (last === undefined) {
			words.push(segment);
		} else if (isWordLike && /[\p{L}\p{N}]/u.test(last)) {
			words.push(last, segment);
		} else {
			words.push(last + segment);
		}
	}
	return words;
}

/** What comes into focus by itself: a run of words, or a link or a bit of code in one piece. */
interface Part {
	node: ChildNode;
	words: string[];
}

function partsOf(parent: Element, locale: Locale): Part[] {
	return parent.children.flatMap((node): Part[] => {
		if (isText(node)) {
			return [{ node, words: wordsOf(node.data, locale) }];
		}
		if (!isTag(node) || node.name === "br") {
			return [];
		}
		return ["a", "code", "sup", "span"].includes(node.name)
			? [{ node, words: [DomUtils.textContent(node)] }]
			: partsOf(node, locale);
	});
}

/**
 * A piece of a thought that comes into focus by itself (global.css, "Thoughts"): `at` is when, from
 * 0, the first, to 1. A line may break after it, and in Chinese only there.
 */
const focusWord = (html: string, at: number, isEnd: boolean) =>
	`<span data-word${isEnd ? ' data-stop="true"' : ""} style="--s:${Number(at.toFixed(3))}">${html}</span><wbr>`;

export interface Prepared {
	content: ChildNode[];
	/** There is more of it than fits. */
	more: boolean;
}

/** The blocks of a thought that fit into the lens, from its beginning. */
function fitting(blocks: ChildNode[]): ChildNode[] {
	let room = ROOM;
	const until = blocks.findIndex((block, i) => {
		const kind = kindOf(block);
		const isShort = DomUtils.textContent(block).trim().split("\n").length <= CODE_LINES;
		const words = kind === "words" || kind === "list" ? roomOf(plainText([block])) : 0;
		const fits = kind === "code" ? isShort : kind !== "other" && words <= room;
		room -= words;
		return !fits || i >= BLOCKS;
	});
	return until === -1 ? blocks : blocks.slice(0, until);
}

/**
 * The part of a thought that fits into the lens, its words marked with the moment they come into
 * focus. Lists, pictures and code are left whole.
 */
export function prepareThought(html: string, locale: Locale): Prepared {
	const all = parse(html);
	const content = fitting(all);
	const parts = content.flatMap((block) => {
		const own = kindOf(block) === "words" && isTag(block) ? partsOf(block, locale) : [];
		return own.map(({ node, words }, i) => ({ node, words, isLast: i === own.length - 1 }));
	});
	const total = parts.reduce((sum, { words }) => sum + words.length, 0);
	const size = Math.ceil(total / PIECES);
	let at = 0;
	for (const { node, words, isLast } of parts) {
		let marked = "";
		for (let i = 0; i < words.length; i += size) {
			const text = words.slice(i, i + size).join("");
			const isEnd = isLast && i + size >= words.length && /[。！？]$/u.test(text);
			const shown = isText(node) ? escapeText(text) : htmlOf(node);
			marked += focusWord(shown, at / total, isEnd);
			at += Math.min(size, words.length - i);
		}
		replaceWith(node, marked);
	}
	return { content, more: content.length < all.length };
}

/** A block in words: a picture by its description, a link by what it leads to. */
function wordsFor(block: ChildNode): string {
	const piece = piecesOf([block]).at(0);
	if (piece?.kind === "link") {
		return piece.link.title;
	}
	const picture = isTag(block) && DomUtils.findOne(({ name }) => name === "img", [block]);
	return picture ? (DomUtils.getAttributeValue(picture, "alt") ?? "") : plainText([block]);
}

/** A thought in words, for who cannot see it. */
export const saidIn = (html: string) => parse(html).map(wordsFor).filter(Boolean).join(" ");
