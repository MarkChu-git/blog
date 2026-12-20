/**
 * Builders for trailer lines. The trailer keyword is assembled from parts so that no file in this
 * repository contains a line the co-author policy would flag.
 */
const KEY = ["Co-Authored", "By"].join("-");

/** The canonical trailer keyword, built at runtime. */
export const TRAILER_KEY = KEY;

/** A `Co-Authored-By: <value>` line. */
export function trailer(value: string, key: string = KEY): string {
	return `${key}: ${value}`;
}

/** A model-ish name assembled from parts (never written as a literal in the repo). */
export function name(...parts: string[]): string {
	return parts.join("");
}

/** Typical conventional-commit subject used by the fixtures. */
export const SUBJECT = "feat(site): add a thing";

/** A subject, a blank line, a body paragraph and a footer made of the given lines. */
export function message(footer: string[] = [], body = "Explain why, not what."): string {
	const parts = [SUBJECT, "", body];
	if (footer.length > 0) {
		parts.push("", ...footer);
	}
	return `${parts.join("\n")}\n`;
}
