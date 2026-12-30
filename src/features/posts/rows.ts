import type { Locale } from "../../i18n/locale";
import { entryPath } from "../../inkstone/addresses";
import { readingTime, type Entry } from "../../inkstone/entries";
import { coverImage } from "../../utils/cover-image";
import type { IndexEntry } from "./PostIndex";

/** Posts as the lists show them, with the pictures their rows hold back. */
export const postRows = (locale: Locale, entries: Entry[]): Promise<IndexEntry[]> =>
	Promise.all(
		entries.map(async (entry) => ({
			href: entryPath(locale, "posts", entry),
			title: entry.title,
			summary: entry.excerpt,
			date: entry.publishedAt,
			image: await coverImage(entry.cover),
			readingTime: readingTime(entry, locale),
		})),
	);
