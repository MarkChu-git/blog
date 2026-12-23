/** "Part 1: ", "（1）：", "第一篇：" and the like, once the name of the series is gone. */
const NUMBERING =
	/^(?:part|第)?\s*[\d一二三四五六七八九十]+\s*[部篇章节]?分?\s*(?:\p{P}[\s\p{P}]*|$)/iu;

/**
 * The title of a part without what its card says already: "Tools, Part 2: Knives" is "Knives" in
 * the series "Tools", where it has its number beside it.
 */
export function partTitle(series: string, title: string): string {
	if (!title.toLowerCase().startsWith(series.toLowerCase())) {
		return title;
	}
	const rest = title.slice(series.length);
	// "Toolsmiths" and "Tools for writing" only begin with the same word.
	const mark = /^(?:\s*\p{P}[\s\p{P}]*|\s+(?=part\s*\d|第))/iu.exec(rest);
	const own = mark ? rest.slice(mark[0].length).replace(NUMBERING, "") : "";
	return own === "" ? title : own;
}
