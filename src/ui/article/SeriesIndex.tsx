import { Text } from "@astryxdesign/core/Text";

import { DEFAULT_LOCALE, type Locale } from "../../i18n/locale";
import { pageStrings } from "../../i18n/page";
import { Container, PageHeader, type Intro } from "../Container";
import { SeriesCards, type SeriesCardProps } from "./SeriesCards";

/** /series: every series, each with its posts. */
export function SeriesIndex({
	locale = DEFAULT_LOCALE,
	intro,
	series,
}: {
	locale?: Locale;
	intro: Intro;
	series: SeriesCardProps[];
}) {
	return (
		<Container>
			<PageHeader
				title={intro.title}
				titleEditProps={intro.titleEditProps}
				description={intro.description}
			/>
			{series.length === 0 ? (
				<Text color="secondary">{pageStrings[locale].series.list.empty}</Text>
			) : (
				<SeriesCards locale={locale} series={series} />
			)}
		</Container>
	);
}
