import { sanitizeHref } from "emdash";

/**
 * Href for a link stored in a plain `string` field, or undefined when there
 * is nothing safe to link to. EmDash only validates `url` fields on save, so
 * these can hold `javascript:` or `data:` URLs. sanitizeHref() maps those
 * (and empty values) to "#", which callers should treat as "skip the link".
 */
export function safeHref(value: string | null | undefined): string | undefined {
	const href = sanitizeHref(value);
	return href === "#" ? undefined : href;
}
