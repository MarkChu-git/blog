import { DATE_LOCALE, DEFAULT_LOCALE, type Locale } from "../i18n/locale";

/** One date format for the whole site: "December 20, 2026", "2026年12月20日". */
export function formatDate(
	date: Date | string | null | undefined,
	locale: Locale = DEFAULT_LOCALE,
): string {
	if (!date) {
		return "";
	}
	const d = typeof date === "string" ? new Date(date) : date;
	if (Number.isNaN(d.getTime())) {
		return "";
	}
	return d.toLocaleDateString(DATE_LOCALE[locale], {
		year: "numeric",
		month: "long",
		day: "numeric",
	});
}

/** Compact date for meta text, on the UTC calendar: "Dec 20, 2026". */
export function formatDateShort(
	date: Date | string | null | undefined,
	locale: Locale = DEFAULT_LOCALE,
): string {
	if (!date) {
		return "";
	}
	const d = typeof date === "string" ? new Date(date) : date;
	if (Number.isNaN(d.getTime())) {
		return "";
	}
	return d.toLocaleDateString(DATE_LOCALE[locale], {
		year: "numeric",
		month: "short",
		day: "numeric",
		timeZone: "UTC",
	});
}

/** A day in a row of days: "Dec 20", with the year where it is another one than the day before had. */
export function formatDay(date: Date, before: Date | undefined, locale: Locale): string {
	const sameYear = !before || before.getUTCFullYear() === date.getUTCFullYear();
	return date.toLocaleDateString(DATE_LOCALE[locale], {
		year: sameYear ? undefined : "numeric",
		month: "short",
		day: "numeric",
		timeZone: "UTC",
	});
}

/**
 * Keeps a number on the same line as the word before it ("Part 3"), so a balanced title never
 * starts a line with "3:".
 */
export function keepNumbers(title: string): string {
	return title.replaceAll(/(?<=\p{L}) (?=\d+\b)/gu, "\u00A0");
}
