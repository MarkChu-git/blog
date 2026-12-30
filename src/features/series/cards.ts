import type { Locale } from "../../i18n/locale";
import { entryPath, groupPath } from "../../inkstone/addresses";
import { partTitle, type Group } from "../../inkstone/terms";
import { coverImage, WIDE } from "../../utils/cover-image";
import type { SeriesCardProps } from "./SeriesCards";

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
