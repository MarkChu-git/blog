/** Emdash FTS snippets: escaped text with the matches wrapped in `<mark>`. */
const ENTITIES: Record<string, string> = {
	"&amp;": "&",
	"&lt;": "<",
	"&gt;": ">",
	"&quot;": '"',
	"&#39;": "'",
	"&#x27;": "'",
};

export const MARK_TAG = /<\/?mark>/gu;

export const decodeSnippet = (s: string) =>
	s.replaceAll(/&(?:amp|lt|gt|quot|#39|#x27);/gu, (m) => ENTITIES[m] ?? m);

/** The snippet as one short line of plain text, cut between words. */
export function snippetLine(html: string, max = 72): string {
	const text = decodeSnippet(html.replaceAll(MARK_TAG, "")).replaceAll(/\s+/gu, " ").trim();
	if (text.length <= max) {
		return text;
	}
	const cut = text.slice(0, max);
	const space = cut.lastIndexOf(" ");
	return `${(space > 0 ? cut.slice(0, space) : cut).replace(/[\s.,;:]+$/u, "")}…`;
}
