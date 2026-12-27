/**
 * A text as Inkstone gives it, HTML, cut into what this site draws itself and all the rest. Code,
 * callouts, buttons, pictures and links to other sites have a component of their own
 * (`src/components/Pieces.astro`); what is only text goes out as it came.
 */
import render from "dom-serializer";
import {
	isTag,
	isText,
	type ChildNode,
	type Element,
	type ParentNode,
	type Text,
} from "domhandler";
import { escapeText } from "entities";
import { DomUtils, parseDocument } from "htmlparser2";

import { fromCard, fromFrame } from "../link/read";
import type { LinkData } from "../link/types";
import { hasClass, isNamed, within } from "./nodes";

export type Tone = "note" | "tip" | "warning" | "danger";

export type Piece =
	| { kind: "html"; html: string }
	/** Something with a piece in it: a list item with code, a figure with its picture. */
	| { kind: "element"; name: string; attributes: Record<string, string>; pieces: Piece[] }
	| { kind: "code"; code: string; language?: string; filename?: string }
	| { kind: "callout"; tone: Tone; sign?: string; title?: string; pieces: Piece[] }
	| { kind: "button"; href: string; label: string }
	| { kind: "image"; attributes: Record<string, string> }
	| { kind: "link"; link: LinkData };

/** Inkstone's callouts have a colour and a sign of the writer's choice; those here have a meaning. */
const TONES: Record<string, Tone> = { green: "tip", yellow: "warning", red: "danger" };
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
	const text = within(card, "kg-callout-text")?.children ?? [];
	// `> [!warning] Mind` becomes a first line in bold.
	const [first, second] = [text.at(0), text.at(1)];
	const isTitled = isNamed(first, "strong") && isNamed(second, "br");
	return {
		kind: "callout",
		tone: TONES[color] ?? "note",
		sign: sign && !USUAL_SIGNS.has(sign) ? sign : undefined,
		title: isTitled ? DomUtils.textContent(first) : undefined,
		pieces: cut(isTitled ? text.slice(2) : text),
	};
}

/** What has a component of its own here, or nothing. */
function ownPiece(element: Element): Piece | undefined {
	const { name, attribs: attributes } = element;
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
	const link = hasClass(element, "kg-bookmark-card")
		? fromCard(element)
		: hasClass(element, "kg-embed-card")
			? fromFrame(element)
			: undefined;
	return link && { kind: "link", link };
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
		DomUtils.appendChild(root, list);
	}
}

/** The text as a tree: for whoever wants to look into it, or change it, before it is drawn. */
export function parse(html: string, name = ""): ChildNode[] {
	const root = parseDocument(html);
	withFootnotes(root, name);
	return root.children;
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
