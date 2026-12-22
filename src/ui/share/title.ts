export const isChinese = (text: string) => /\p{Script=Han}/u.test(text);

/**
 * A title with a place to break after each word. Chinese is written without spaces, and a line
 * broken inside a word reads badly; the platform knows the words.
 */
export function words(title: string): string {
	if (!isChinese(title)) {
		return title;
	}
	let line = "";
	for (const { segment } of new Intl.Segmenter("zh", { granularity: "word" }).segment(title)) {
		// Never before a comma, never after an opening bracket.
		const isTied =
			/(?:^|[\p{Ps}\p{Pi}\s])$/u.test(line) || /^[\p{Pe}\p{Pf}\p{Po}\s]/u.test(segment);
		line += isTied ? segment : `\u200B${segment}`;
	}
	return line;
}
