import type { Locale } from "../i18n/locale";

/** More pieces than this and a long note costs more to draw than it shows. */
const MOST = 20;

/**
 * A text cut where it can come into focus piece by piece: its words, Chinese ones too (the platform
 * knows where they end), each with the punctuation and the space after it. A long text is cut into
 * groups of words. Joined again the pieces are the text.
 */
export function wordsOf(text: string, locale: Locale): string[] {
	const words: string[] = [];
	for (const { segment, isWordLike } of new Intl.Segmenter(locale, {
		granularity: "word",
	}).segment(text)) {
		const last = words.pop();
		if (last === undefined) {
			words.push(segment);
		} else if (isWordLike && /[\p{L}\p{N}]/u.test(last)) {
			words.push(last, segment);
		} else {
			words.push(last + segment);
		}
	}
	const size = Math.ceil(words.length / MOST);
	return Array.from({ length: Math.ceil(words.length / size) }, (_, i) =>
		words.slice(i * size, (i + 1) * size).join(""),
	);
}
