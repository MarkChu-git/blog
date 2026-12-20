import path from "node:path";

type Matcher = (file: string, pattern: string) => boolean;

// `path.matchesGlob` ships with Node 22 but is missing from the bundled type definitions.
const matcher = (path as unknown as { matchesGlob: Matcher }).matchesGlob;

/** True when `file` matches the glob `pattern` (braces and `**` supported). */
export function matchesGlob(file: string, pattern: string): boolean {
	return matcher(file, pattern);
}
