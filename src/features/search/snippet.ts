/** Snippets of the search (`search.ts`): escaped text with the matches wrapped in `<mark>`. */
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
	const words = text.slice(0, max + 1).replace(/\s\S*$/u, "");
	return `${words.slice(0, max).replace(/[\s.,;:]+$/u, "")}…`;
}
