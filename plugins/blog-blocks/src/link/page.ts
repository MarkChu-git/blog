import { decodeHTML } from "entities";
import { Parser } from "htmlparser2";

/** What a page says of itself in its head. */
export interface PageInfo {
	meta: Map<string, string>;
	title: string;
	/** Where it answers for itself (oEmbed discovery). */
	oembed?: string;
}

/** On one line, without what cannot be seen (direction marks and the like). */
const squeeze = (text: string) =>
	text
		.replaceAll(/[\u200B\u200E\u200F\u202A-\u202E\u2066-\u2069\uFEFF]/gu, "")
		.replaceAll(/\s+/gu, " ")
		.trim();
/** Some sites escape twice. */
export const plain = (text: string) => squeeze(/&#?\w+;/u.test(text) ? decodeHTML(text) : text);

function parsePart(html: string): PageInfo {
	const info: PageInfo = { meta: new Map(), title: "" };
	let inTitle = false;
	const parser = new Parser({
		onopentag(name, at: Partial<Record<string, string>>) {
			if (name === "meta") {
				const key = (at.property ?? at.name ?? at.itemprop ?? "").toLowerCase();
				const value = plain(at.content ?? "");
				if (key && value && !info.meta.has(key)) {
					info.meta.set(key, value);
				}
			} else if (name === "link" && /^application\/json\+oembed$/iu.test(at.type ?? "")) {
				info.oembed ??= at.href;
			}
			// Pictures have titles too (SVG): only the first one is the page's.
			inTitle = name === "title" && !info.title;
		},
		ontext(text) {
			if (inTitle) {
				info.title += text;
			}
		},
		onclosetag(name) {
			if (name === "title") {
				inTitle = false;
			}
		},
	});
	parser.end(html);
	info.title = plain(info.title);
	return info;
}

/** Enough for any head, and an end to a page that has none. */
const LIMIT = 1_500_000;

export function readPage(html: string): PageInfo {
	const end = html.search(/<\/head>/iu);
	const head = parsePart(html.slice(0, end > 0 ? end : LIMIT));
	return head.meta.has("og:title") || end < 0 ? head : parsePart(html.slice(0, LIMIT));
}

/** The words of a page in the letters it was written in: much of the Chinese web is not UTF-8. */
export function decodePage(bytes: ArrayBuffer, contentType: string): string {
	const start = new TextDecoder("latin1").decode(bytes.slice(0, 2048));
	const charset =
		/charset=["']?([\w-]+)/iu.exec(contentType)?.[1] ??
		/<meta[^>]+charset=["']?([\w-]+)/iu.exec(start)?.[1] ??
		"utf8";
	try {
		return new TextDecoder(charset).decode(bytes);
	} catch {
		return new TextDecoder().decode(bytes);
	}
}

/** The words of the first quotation in a snippet of HTML, and the last thing linked in it. */
export function readQuote(html: string): { text: string; last: string } {
	let text = "";
	let last = "";
	let inText = false;
	let inLink = false;
	const parser = new Parser({
		onopentag(name) {
			if (name === "p") {
				text += text ? "\n" : "";
				inText = true;
			} else if (name === "br" && inText) {
				text += "\n";
			} else if (name === "a") {
				inLink = true;
				last = "";
			}
		},
		ontext(words) {
			text += inText ? words : "";
			last += inLink ? words : "";
		},
		onclosetag(name) {
			if (name === "p") {
				inText = false;
			} else if (name === "a") {
				inLink = false;
			}
		},
	});
	parser.end(html);
	return { text: text.trim(), last: last.trim() };
}

/** The first frame in a snippet of HTML. */
export function readFrame(html: string): Record<string, string> | undefined {
	let frame: Record<string, string> | undefined;
	const parser = new Parser({
		onopentag(name, attributes) {
			if (name === "iframe") {
				frame ??= attributes;
			}
		},
	});
	parser.end(html);
	return frame;
}
