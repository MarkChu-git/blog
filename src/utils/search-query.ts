/** Longest query; anything past it cannot be a useful search. */
export const MAX_QUERY_LENGTH = 200;

/** The visitor's query with control characters and excess length removed. */
export function cleanQuery(raw: string | null): string {
	return (raw ?? "")
		.replaceAll(/\p{Cc}/gu, " ")
		.trim()
		.slice(0, MAX_QUERY_LENGTH);
}
