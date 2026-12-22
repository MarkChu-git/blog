/**
 * A thought can be anything the editor can write: a line, a paragraph, a quotation, a picture, a
 * piece of code. This reads from the content how it should look, and prepares it for the lens on
 * the home page, where text comes into focus word by word.
 */
import { linkOf, type LinkBlock } from "@local/blog-blocks/link";
import type { PortableTextBlock } from "emdash";

import type { Locale } from "../i18n/locale";

export type ThoughtLook = "line" | "text" | "quote" | "picture" | "code" | "link";

interface Span {
	_type: "span";
	_key?: string;
	text: string;
	marks?: string[];
}
interface TextBlock extends PortableTextBlock {
	_type: "block";
	style?: string;
	listItem?: string;
	children: Span[];
	markDefs?: { _key: string; _type: string; [key: string]: unknown }[];
}

const isText = (block: PortableTextBlock): block is TextBlock =>
	block._type === "block" && Array.isArray(block.children);

const textOf = (block: PortableTextBlock) =>
	isText(block) ? block.children.map(({ text }) => text).join("") : "";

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

export function lookOf(content: PortableTextBlock[]): ThoughtLook {
	if (content.some(({ _type }) => _type === "image")) {
		return "picture";
	}
	if (content.some(({ _type }) => _type === "code")) {
		return "code";
	}
	if (content.some(({ _type }) => _type === "linkcard")) {
		return "link";
	}
	const texts = content.filter(isText);
	if (texts[0]?.style === "blockquote") {
		return "quote";
	}
	const plain = texts.every(({ style = "normal", listItem }) => style === "normal" && !listItem);
	const room = roomOf(texts.map(textOf).join(""));
	return plain && texts.length === content.length && room <= LINE ? "line" : "text";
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

/** Whether a piece of text is cut at all: a link or a bit of code comes into focus in one piece. */
const isWhole = (span: Span, { markDefs = [] }: TextBlock) =>
	(span.marks ?? []).some((mark) => mark === "code" || markDefs.some(({ _key }) => _key === mark));

export interface Prepared {
	content: PortableTextBlock[];
	/** There is more of it than fits. */
	more: boolean;
}

/**
 * The part of a thought that fits into the lens, its words marked with the moment they come into
 * focus: `s` from 0, the first, to 1. `FocusWord.astro` renders the mark. Lists are left whole,
 * item by item.
 */
export function prepareThought(all: PortableTextBlock[], locale: Locale): Prepared {
	const content: PortableTextBlock[] = [];
	let room = ROOM;
	let blocks = 0;
	let inList = false;
	for (const block of all) {
		const code = block._type === "code" && typeof block.code === "string" ? block.code : null;
		const fits =
			block._type === "image" ||
			block._type === "linkcard" ||
			(isText(block) && roomOf(textOf(block)) <= room) ||
			(code !== null && code.split("\n").length <= CODE_LINES);
		const isItem = isText(block) && !!block.listItem;
		blocks += isItem && inList ? 0 : 1;
		if (!fits || blocks > BLOCKS) {
			break;
		}
		inList = isItem;
		room -= roomOf(textOf(block));
		content.push(block);
	}

	const cut = content.map((block) =>
		isText(block) && !block.listItem
			? block.children.map((span) =>
					isWhole(span, block) ? [span.text] : wordsOf(span.text, locale),
				)
			: null,
	);
	const total = cut.reduce((sum, spans) => sum + (spans?.flat().length ?? 0), 0);
	const size = Math.ceil(total / PIECES);
	let at = 0;
	const prepared = content.map((block, b) => {
		const words = cut[b];
		if (!words || !isText(block)) {
			return block;
		}
		const markDefs = [...(block.markDefs ?? [])];
		const children = block.children.flatMap((span, c) => {
			const own = words[c] ?? [];
			const pieces = Array.from({ length: Math.ceil(own.length / size) }, (_, i) =>
				own.slice(i * size, (i + 1) * size).join(""),
			);
			const marked: Span[] = [];
			for (const [i, text] of pieces.entries()) {
				const key = `word-${b}-${c}-${i}`;
				markDefs.push({
					_key: key,
					_type: "word",
					s: Number((at / total).toFixed(3)),
					stop: /[。！？]$/u.test(text) && c === words.length - 1 && i === pieces.length - 1,
				});
				marked.push({ _type: "span", _key: key, text, marks: [...(span.marks ?? []), key] });
				at += Math.min(size, own.length - i * size);
			}
			return marked;
		});
		return { ...block, children, markDefs };
	});
	return { content: prepared, more: content.length < all.length };
}

/** A block in words: a picture by its description, a link by what it leads to. */
function wordsFor(block: PortableTextBlock): string {
	if (block._type === "linkcard") {
		return linkOf(block as LinkBlock)?.title ?? "";
	}
	return typeof block.alt === "string" ? block.alt : textOf(block);
}

/** A thought in words, for who cannot see it. */
export const saidIn = (content: PortableTextBlock[]) =>
	content
		.map((block) => wordsFor(block))
		.filter(Boolean)
		.join(" ");
