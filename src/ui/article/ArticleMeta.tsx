import { Avatar } from "@astryxdesign/core/Avatar";
import { Text } from "@astryxdesign/core/Text";
import { colorVars, spacingVars } from "@astryxdesign/core/theme/tokens.stylex";
import * as stylex from "@stylexjs/stylex";

import { DEFAULT_LOCALE, type Locale } from "../../i18n/locale";
import { pageStrings } from "../../i18n/page";
import type { ArticleMetaData } from "./types";

const styles = stylex.create({
	column: {
		display: "flex",
		flexDirection: "column",
		gap: spacingVars["--spacing-0-5"],
		fontSize: "0.875rem",
		lineHeight: 1.6,
		color: colorVars["--color-text-disabled"],
	},
	bylines: {
		display: "flex",
		flexDirection: "column",
		gap: spacingVars["--spacing-2"],
		marginBlockEnd: spacingVars["--spacing-3"],
	},
	byline: { display: "flex", alignItems: "center", gap: spacingVars["--spacing-2"] },
	part: {
		color: {
			default: colorVars["--color-text-secondary"],
			":hover": colorVars["--color-text-primary"],
		},
		textDecoration: "none",
	},
	bylineText: { display: "flex", flexDirection: "column" },
});

/** Left column of the article: when, how long, which part. Tags wait at the end of the text. */
export function ArticleMeta({
	meta,
	locale = DEFAULT_LOCALE,
}: {
	meta: ArticleMetaData;
	locale?: Locale;
}) {
	const t = pageStrings[locale];
	const { bylines, date, dateTime, readingTime, series } = meta;
	return (
		<div {...stylex.props(styles.column)}>
			{bylines.length > 0 ? (
				<div {...stylex.props(styles.bylines)}>
					{bylines.map((b) => (
						<div key={b.name} {...stylex.props(styles.byline)}>
							<Avatar name={b.name} src={b.avatarUrl ?? undefined} size="sm" tooltip={false} />
							<div {...stylex.props(styles.bylineText)}>
								<Text size="sm" weight="medium">
									{b.name}
								</Text>
								{b.role ? (
									<Text size="xsm" color="disabled">
										{b.role}
									</Text>
								) : null}
							</div>
						</div>
					))}
				</div>
			) : null}
			{date ? <time dateTime={dateTime ?? undefined}>{date}</time> : null}
			<span>{t.minRead(readingTime)}</span>
			{series ? (
				<a
					href={series.href}
					{...stylex.props(styles.part)}
					aria-label={t.article.partOf(series.part, series.total, series.label)}
				>
					{t.article.part(series.part, series.total)}
				</a>
			) : null}
		</div>
	);
}
