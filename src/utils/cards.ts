import type { Locale } from "../i18n/locale";
import { entryPath, groupPath } from "../inkstone/addresses";
import { readingTime, type Entry } from "../inkstone/entries";
import { partTitle, type Group } from "../inkstone/terms";
import type { SeriesCardProps } from "../ui/article/SeriesCards";
import type { IndexEntry } from "../ui/home/PostIndex";
import { coverImage, WIDE } from "./cover-image";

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

/** Series as their cards show them. */
export const seriesCards = (locale: Locale, series: Group[]): Promise<SeriesCardProps[]> =>
	Promise.all(
		series.map(async ({ slug, label, description, cover, entries }) => ({
			title: label,
			href: groupPath(locale, "series", slug),
			description,
			image: await coverImage(cover, WIDE),
			parts: entries.map((entry) => ({
				title: partTitle(label, entry.title),
				href: entryPath(locale, "posts", entry),
			})),
		})),
	);
