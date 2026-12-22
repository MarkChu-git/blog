import { Text } from "@astryxdesign/core/Text";

import { DEFAULT_LOCALE, type Locale } from "../../i18n/locale";
import { pageStrings } from "../../i18n/page";
import { Container, PageHeader } from "../Container";
import { PostIndex, type IndexEntry } from "../home/PostIndex";

export interface SeriesPageProps {
	locale?: Locale;
	title: string;
	/** What it is about, from the admin. */
	description?: string;
	parts: IndexEntry[];
}

/** One series: its parts in reading order. */
export function SeriesPage({
	locale = DEFAULT_LOCALE,
	title,
	description,
	parts,
}: SeriesPageProps) {
	const t = pageStrings[locale].series;
	return (
		<Container>
			<PageHeader kicker={t.kicker} title={title} description={description} />
			{parts.length === 0 ? (
				<Text color="secondary">{t.empty}</Text>
			) : (
				<PostIndex
					locale={locale}
					ordered
					level={2}
					entries={parts.map((p, i) => ({ ...p, mark: t.mark(i + 1) }))}
				/>
			)}
		</Container>
	);
}
