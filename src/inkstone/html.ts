/**
 * A text as Inkstone gives it, HTML, cut into what this site draws itself and all the rest. Code,
 * callouts, buttons, pictures and links to other sites have a component of their own
 * (`src/components/Pieces.astro`); what is only text goes out as it came.
 */
import render from "dom-serializer";
import {
	cloneNode,
	isTag,
	isText,
	Text,
	type ChildNode,
	type Element,
	type ParentNode,
} from "domhandler";
import { escapeText } from "entities";
import { DomUtils, parseDocument } from "htmlparser2";
import { parseSrcset, stringifySrcset } from "srcset";

import { fromCard, fromFrame, fromSong } from "../link/read";
import type { LinkData } from "../link/types";
import { hasClass, isNamed, within } from "./nodes";

/** What a callout is for. Each has a shape of its own (src/components/Callout.astro). */
export const TONES = [
	"note",
	"info",
	"summary",
	"todo",
	"tip",
	"success",
	"important",
	"example",
	"question",
	"warning",
	"danger",
] as const;
export type Tone = (typeof TONES)[number];

export type Piece =
	| { kind: "html"; html: string }
	/** Something with a piece in it: a list item with code, a figure with its picture. */
	| { kind: "element"; name: string; attributes: Record<string, string>; pieces: Piece[] }
	| { kind: "code"; code: string; language?: string; filename?: string }
	| { kind: "callout"; tone: Tone; sign?: string; title?: string; pieces: Piece[] }
	| { kind: "button"; href: string; label: string }
	/** `words` stand under one picture of a gallery. */
	| { kind: "image"; attributes: Record<string, string>; words?: string }
	/** `caption` is what was written under its card, as HTML. */
	| { kind: "link"; link: LinkData; caption?: string }
	/** A sound of the writer's own, with its title and maybe a picture. */
	| { kind: "sound"; src: string; title: string; cover?: string }
	/** A file to take away: its title, and what it is ("CSV · 1.4 KB"). */
	| { kind: "file"; href: string; name?: string; title: string; about: string }
	/** The works a text names, as a list. */
	| { kind: "references"; html: string };

/**
 * Inkstone's callouts have a sign and a colour; those here have a meaning. These are the pairs that
 * `> [!tip]` and its like are kept as.
 */
const MEANINGS: Partial<Record<string, Tone>> = {
	"📝 blue": "note",
	"ℹ️ blue": "info",
	"📋 blue": "summary",
	"☑️ blue": "todo",
	"💡 green": "tip",
	"✅ green": "success",
	"❗ purple": "important",
	"🔎 purple": "example",
	"❓ yellow": "question",
	"⚠️ yellow": "warning",
	"🛑 red": "danger",
	"❌ red": "danger",
	"🐛 red": "danger",
};
/** What is left when somebody chose the two apart. */
const BY_COLOR: Partial<Record<string, Tone>> = {
	green: "tip",
	yellow: "warning",
	red: "danger",
	purple: "important",
};
/** What stands on a callout anyway, and says no more than its colour. */
const USUAL_SIGNS = new Set(["💡", "ℹ️", "📝", "⚠️", "🛑", "✅"]);

const childNamed = (element: Element, name: string) =>
	element.children.find((child): child is Element => isNamed(child, name));

function codeOf(pre: Element, filename?: string): Piece {
	const code = childNamed(pre, "code");
	const language = /(?:^|\s)language-(\S+)/u.exec(code?.attribs.class ?? "")?.[1];
	return { kind: "code", code: DomUtils.textContent(pre), language, filename };
}

function calloutOf(card: Element): Piece {
	const color = /kg-callout-card-(\w+)/u.exec(card.attribs.class)?.[1] ?? "";
	const emoji = within(card, "kg-callout-emoji");
	const sign = emoji ? DomUtils.textContent(emoji).trim() : "";
	const meaning = MEANINGS[`${sign} ${color}`];
	const text = within(card, "kg-callout-text")?.children ?? [];
	// `> [!warning] Mind` becomes a first line in bold.
	const [first, second] = [text.at(0), text.at(1)];
	const isTitled = isNamed(first, "strong") && isNamed(second, "br");
	return {
		kind: "callout",
		tone: meaning ?? BY_COLOR[color] ?? "note",
		sign: sign && !meaning && !USUAL_SIGNS.has(sign) ? sign : undefined,
		title: isTitled ? DomUtils.textContent(first) : undefined,
		pieces: cut(isTitled ? text.slice(2) : text),
	};
}

const textOf = (card: Element, name: string) => {
	const part = within(card, name);
	return part ? DomUtils.textContent(part).trim() : "";
};

function soundOf(card: Element): Piece | undefined {
	const audio = DomUtils.getElementsByTagName("audio", card).at(0);
	return (
		audio && {
			kind: "sound",
			src: audio.attribs.src,
			title: textOf(card, "kg-audio-title"),
			cover: within(card, "kg-audio-thumbnail")?.attribs.src,
		}
	);
}

function fileOf(card: Element): Piece | undefined {
	const link = childNamed(card, "a");
	return (
		link && {
			kind: "file",
			href: link.attribs.href,
			name: link.attribs.download,
			title: textOf(card, "kg-file-card-title") || link.attribs.download,
			about: textOf(card, "kg-file-card-metadata"),
		}
	);
}

/** A table in a frame of its own: one that is wider than the column moves in it, not the page. */
const tableOf = (table: Element): Piece => ({
	kind: "element",
	name: "div",
	// Whoever has no mouse has to reach it to move it.
	attributes: { class: "table-frame", tabindex: "0" },
	pieces: [
		{ kind: "element", name: "table", attributes: table.attribs, pieces: cut(table.children) },
	],
});

/** A picture of a gallery that has words of its own, which belong under it and not beside it. */
function pictureWithWords(box: Element): Piece | undefined {
	const image = childNamed(box, "img");
	const words = textOf(box, "kg-gallery-caption");
	return image && words
		? {
				kind: "element",
				name: "div",
				attributes: { class: "kg-gallery-image" },
				pieces: [{ kind: "image", attributes: image.attribs, words }],
			}
		: undefined;
}

/**
 * What leads to another site, and what the writer says under it. What is under a frame is its title
 * already (src/link/read.ts).
 */
function linkOf(element: Element): Piece | undefined {
	const read = [
		{ of: "kg-bookmark-card", from: fromCard },
		{ of: "kg-embed-card", from: fromFrame },
		{ of: "ink-music", from: fromSong },
	].find((kind) => hasClass(element, kind.of));
	const link = read?.from(element);
	const caption = read?.from === fromCard ? childNamed(element, "figcaption") : undefined;
	return link && { kind: "link", link, caption: caption && htmlOf(caption.children) };
}

const isInBlock = (element: Element): boolean =>
	hasClass(element, "ink-block") ||
	(element.parent !== null && isTag(element.parent) && isInBlock(element.parent));

/** What has a component of its own here, or nothing. */
function ownPiece(element: Element): Piece | undefined {
	const { name, attribs: attributes } = element;
	if (name === "table" && !isInBlock(element)) {
		return tableOf(element);
	}
	if (hasClass(element, "references")) {
		return { kind: "references", html: htmlOf(element.children) };
	}
	if (hasClass(element, "kg-gallery-image")) {
		return pictureWithWords(element);
	}
	if (hasClass(element, "kg-audio-card")) {
		return soundOf(element);
	}
	if (hasClass(element, "kg-file-card")) {
		return fileOf(element);
	}
	if (name === "pre") {
		return codeOf(element);
	}
	if (name === "img") {
		return { kind: "image", attributes };
	}
	if (hasClass(element, "kg-code-card")) {
		const pre = childNamed(element, "pre");
		const caption = childNamed(element, "figcaption");
		return pre && codeOf(pre, caption && DomUtils.textContent(caption).trim());
	}
	if (hasClass(element, "kg-callout-card")) {
		return calloutOf(element);
	}
	if (hasClass(element, "kg-button-card")) {
		const link = childNamed(element, "a");
		return link && { kind: "button", href: link.attribs.href, label: DomUtils.textContent(link) };
	}
	return linkOf(element);
}

/** Written with the letters as they are, not `&#x4e2d;`. */
export const htmlOf = (nodes: ChildNode | ChildNode[]): string =>
	render(nodes, { encodeEntities: "utf8" });

/** Neighbours that are only text become one piece again. */
function cut(nodes: ChildNode[]): Piece[] {
	const pieces: Piece[] = [];
	for (const node of nodes) {
		const own = isTag(node) ? ownPiece(node) : undefined;
		if (own) {
			pieces.push(own);
			continue;
		}
		const inside = isTag(node) ? cut(node.children) : [];
		if (isTag(node) && inside.some(({ kind }) => kind !== "html")) {
			pieces.push({ kind: "element", name: node.name, attributes: node.attribs, pieces: inside });
			continue;
		}
		const html = htmlOf(node);
		const last = pieces.at(-1);
		if (last?.kind === "html") {
			last.html += html;
		} else {
			pieces.push({ kind: "html", html });
		}
	}
	return pieces;
}

const NOTE = /^\s*\[\^([^\]]+)\]:\s*/u;
const MARK = /\[\^([^\]]+)\]/gu;

/** Puts other HTML in the place of a node. */
export function replaceWith(node: ChildNode, html: string): void {
	// A copy, because moving a node takes it out of the list it is in.
	// oxlint-disable-next-line unicorn/no-useless-spread
	for (const child of [...parseDocument(html).children]) {
		DomUtils.prepend(node, child);
	}
	DomUtils.removeElement(node);
}

/** Every piece of text that may hold a mark: not what is in code. */
const textsIn = (parent: ParentNode): Text[] =>
	parent.children.flatMap((child) => {
		if (isText(child)) {
			return [child];
		}
		return isTag(child) && !isNamed(child, "pre", "code") ? textsIn(child) : [];
	});

/**
 * Footnotes, `[^1]` and the `[^1]: …` that explains it, which Inkstone leaves to the site. Its own
 * package has this too, but only for a single post, or together with its whole editor
 * (`@tuuhub/inkstone/text`). The name goes into the addresses, for a page with several texts on
 * it.
 */
function withFootnotes(root: ParentNode, name: string): void {
	const notes = new Map<string, string>();
	// A copy, because notes are taken out on the way.
	// oxlint-disable-next-line unicorn/no-useless-spread
	for (const child of [...root.children]) {
		const first = isNamed(child, "p") ? child.children.at(0) : undefined;
		const label = first && isText(first) ? NOTE.exec(first.data)?.[1] : undefined;
		if (label && first && isText(first) && isTag(child)) {
			first.data = first.data.replace(NOTE, "");
			notes.set(label, htmlOf(child.children));
			DomUtils.removeElement(child);
		}
	}
	const order: string[] = [];
	for (const text of textsIn(root)) {
		if (![...text.data.matchAll(MARK)].some(([, label]) => notes.has(label))) {
			continue;
		}
		const html = escapeText(text.data).replaceAll(MARK, (whole, label: string) => {
			if (!notes.has(label)) {
				return whole;
			}
			const isFirst = !order.includes(label);
			if (isFirst) {
				order.push(label);
			}
			const n = order.indexOf(label) + 1;
			const id = isFirst ? ` id="${name}ref-${n}"` : "";
			return `<sup><a href="#${name}note-${n}"${id}>${n}</a></sup>`;
		});
		replaceWith(text, html);
	}
	if (order.length > 0) {
		const items = order.map(
			(label, i) =>
				`<li id="${name}note-${i + 1}">${notes.get(label) ?? ""} <a href="#${name}ref-${i + 1}" aria-label="↑">↑</a></li>`,
		);
		const [list] = parseDocument(`<ol class="footnotes">${items.join("")}</ol>`).children;
		// The remarks belong to the text, so they come before the works it names.
		const works = root.children.find((child) => isTag(child) && hasClass(child, "references"));
		if (works) {
			DomUtils.prepend(works, list);
		} else {
			DomUtils.appendChild(root, list);
		}
	}
}

/** The box of a list of things to do is called what is beside it: Inkstone writes no label. */
function nameBoxes(root: ParentNode): void {
	const labelled = new Set(
		DomUtils.getElementsByTagName("label", root).map((label) => label.attribs.for),
	);
	for (const box of DomUtils.getElementsByTagName("input", root)) {
		const { type, id, title, "aria-label": name, "aria-labelledby": by } = box.attribs;
		const { parent } = box;
		const item = isNamed(parent as ChildNode, "p") ? parent?.parent : parent;
		const isNamedAlready = [name, by, title].some(Boolean) || (id && labelled.has(id));
		if (type !== "checkbox" || isNamedAlready || !isNamed(item as ChildNode, "li")) {
			continue;
		}
		// What is to be done for it has boxes of its own.
		const own = cloneNode(parent as Element, true);
		for (const list of DomUtils.getElementsByTagName((tag) => tag === "ul" || tag === "ol", own)) {
			DomUtils.removeElement(list);
		}
		for (const picture of DomUtils.getElementsByTagName("img", own)) {
			DomUtils.replaceElement(picture, new Text(DomUtils.getAttributeValue(picture, "alt") ?? ""));
		}
		const said = plainText([own]);
		if (said) {
			box.attribs["aria-label"] = said;
		}
	}
}

/** What opens something in Chinese: its left half is empty. */
const OPENS = /^\s*[（［｛「『《〈【〔〖]/u;

/**
 * A message that begins with a bracket seems to stand half a character further in than its second
 * line. Browsers do not agree on how to be told, so it is marked here and drawn back in
 * blocks.css.
 */
function markOpenings(root: ParentNode): void {
	const messages = DomUtils.findAll(
		(element) => hasClass(element, "conversation-conv-bubble"),
		root.children,
	);
	for (const line of messages.flatMap((message) => message.children)) {
		if (isNamed(line, "p") && OPENS.test(DomUtils.textContent(line))) {
			line.attribs["data-opens"] = "";
		}
	}
}

/** The text as a tree: for whoever wants to look into it, or change it, before it is drawn. */
export function parse(html: string, name = ""): ChildNode[] {
	const root = parseDocument(html);
	withFootnotes(root, name);
	nameBoxes(root);
	markOpenings(root);
	return root.children;
}

/** Says of every address where it leads from anywhere, but for a place in the same text. */
export function withWholeAddresses(nodes: ChildNode[], page: string): ChildNode[] {
	const whole = (url: string) => (url.startsWith("#") ? url : (URL.parse(url, page)?.href ?? url));
	for (const { attribs } of DomUtils.findAll(() => true, nodes)) {
		for (const name of ["href", "src"]) {
			if (attribs[name]) {
				attribs[name] = whole(attribs[name]);
			}
		}
		if (attribs.srcset) {
			attribs.srcset = stringifySrcset(
				parseSrcset(attribs.srcset).map((one) => Object.assign(one, { url: whole(one.url) })),
			);
		}
	}
	return nodes;
}

export const piecesOf = (text: string | ChildNode[]): Piece[] =>
	cut(typeof text === "string" ? parse(text) : text);

/** What takes a line of its own. Without a space after it, its last word would grow into the next. */
const BLOCKS = new Set([
	"p",
	"h1",
	"h2",
	"h3",
	"h4",
	"li",
	"blockquote",
	"pre",
	"div",
	"td",
	"th",
	"br",
]);

/** About as much text as there is on the first screen of a phone, under the title. */
const FIRST_SCREEN = 500;

/** How much there is to read in a piece. */
function lengthOf(piece: Piece): number {
	if (piece.kind === "html") {
		return plainText(parseDocument(piece.html).children).length;
	}
	if (piece.kind === "callout") {
		return piece.pieces.reduce((sum, inside) => sum + lengthOf(inside), 0);
	}
	return piece.kind === "code" ? piece.code.length : 0;
}

/** What has the first picture of a text, if that can be seen without scrolling. */
export function openingOf(pieces: Piece[]): Piece | undefined {
	const all = pieces.flatMap((piece) => (piece.kind === "element" ? piece.pieces : [piece]));
	const at = all.findIndex(({ kind }) => kind === "image" || kind === "link");
	const before = all.slice(0, Math.max(at, 0)).reduce((sum, piece) => sum + lengthOf(piece), 0);
	return before < FIRST_SCREEN ? all.at(at === -1 ? all.length : at) : undefined;
}

/** The text in words, for search and for descriptions. */
export function plainText(nodes: ChildNode[]): string {
	const said = (node: ChildNode): string => {
		if (isText(node)) {
			return node.data;
		}
		if (!isTag(node) || node.name === "style" || node.name === "script") {
			return "";
		}
		const inside = node.children.map(said).join("");
		return BLOCKS.has(node.name) ? `${inside} ` : inside;
	};
	return nodes.map(said).join("").replaceAll(/\s+/gu, " ").trim();
}
