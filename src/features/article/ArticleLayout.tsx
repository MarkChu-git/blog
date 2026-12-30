import { spacingVars } from "@astryxdesign/core/theme/tokens.stylex";
import * as stylex from "@stylexjs/stylex";
import type { ReactNode } from "react";

import { DEFAULT_LOCALE, type Locale } from "../../i18n/locale";
import { pageStrings } from "../../i18n/page";
import { bleed } from "../../ui/bleed";
import { Container } from "../../ui/Container";
import { ArticleMeta } from "./ArticleMeta";
import type { ArticleMetaData } from "./types";

// Below this width the side columns fold away and the article is one column.
const WIDE = "@media (min-width: 1100px)";

const styles = stylex.create({
	opening: {
		display: "flex",
		flexDirection: "column",
		gap: { default: spacingVars["--spacing-8"], [WIDE]: "3.5rem" },
		marginBlockEnd: { default: spacingVars["--spacing-10"], [WIDE]: "4.5rem" },
	},
	grid: {
		display: "grid",
		gridTemplateColumns: {
			default: "minmax(0, 680px)",
			[WIDE]: "minmax(160px, 1fr) minmax(0, 680px) minmax(196px, 1fr)",
		},
		columnGap: spacingVars["--spacing-10"],
	},
	side: {
		display: { default: "none", [WIDE]: "block" },
	},
	sticky: { position: "sticky", top: "6rem" },
	// The small type beside the text stands on the same line as the first line of the text.
	meta: { paddingBlockStart: spacingVars["--spacing-1"] },
	contents: { paddingBlockStart: spacingVars["--spacing-1-5"] },
	main: { minWidth: 0 },
});

export interface ArticleLayoutProps {
	locale?: Locale;
	meta: ArticleMetaData;
	/** Title, excerpt and picture, across all three columns. */
	opening?: ReactNode;
	/** Right gutter: the table-of-contents island (rendered by the page). */
	toc?: ReactNode;
	/** Where to go next, across all three columns. */
	ending?: ReactNode;
	/** The reading column. */
	children?: ReactNode;
}

/**
 * The reading view: title and picture across the page, then three columns (meta, 680px of text,
 * table of contents). The side columns fold away below 1100px.
 */
export function ArticleLayout({
	locale = DEFAULT_LOCALE,
	meta,
	opening,
	toc,
	ending,
	children,
}: ArticleLayoutProps) {
	return (
		<Container>
			<article {...stylex.props(bleed.page)}>
				<div className="reading-progress" aria-hidden="true" />
				<div {...stylex.props(styles.opening)}>{opening}</div>
				<div {...stylex.props(styles.grid)}>
					<aside aria-label={pageStrings[locale].article.details} {...stylex.props(styles.side)}>
						<div {...stylex.props(styles.sticky, styles.meta)}>
							<ArticleMeta locale={locale} meta={meta} />
						</div>
					</aside>
					<div {...stylex.props(styles.main)}>{children}</div>
					<aside {...stylex.props(styles.side)}>
						<div {...stylex.props(styles.sticky, styles.contents)}>{toc}</div>
					</aside>
				</div>
				{ending}
			</article>
		</Container>
	);
}
