/**
 * Helpers for `/search`. Kept free of `emdash` imports so they can be unit tested without a
 * database.
 */

/** Longest query sent to the full-text index; anything past it cannot be a useful search. */
export const MAX_QUERY_LENGTH = 200;

/**
 * The visitor's query with control characters (a NUL byte breaks the index) and excess length
 * removed.
 */
export function cleanQuery(raw: string | null): string {
	return (raw ?? "")
		.replaceAll(/\p{Cc}/gu, " ")
		.trim()
		.slice(0, MAX_QUERY_LENGTH);
}

/**
 * What SQLite's FTS5 says about a query it cannot parse. NEAR(a b, x) is one: emdash passes any
 * query that contains an operator word through as written, so the index sees the visitor's syntax.
 */
const PARSE_ERROR =
	/fts5: |syntax error|unterminated string|no such column|malformed MATCH|expected integer|unknown special query/u;

/**
 * True when the error says the full-text index could not parse the query (bad syntax, a column
 * filter on a column that does not exist). That is the visitor's input, so the page shows "no
 * results". Any other error is a real fault: a locked database, a missing index table. Those must
 * surface as a 5xx instead of passing for an empty result.
 */
export function isQueryParseError(error: unknown): boolean {
	const message = error instanceof Error ? error.message : String(error);
	return PARSE_ERROR.test(message);
}
