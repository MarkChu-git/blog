import { spacingVars } from "@astryxdesign/core/theme/tokens.stylex";
import * as stylex from "@stylexjs/stylex";
import type { ReactNode } from "react";

import { ArticleMeta } from "./ArticleMeta";
import type { ArticleMetaData } from "./types";

// Below this width the side columns fold away and the article is one column.
const WIDE = "@media (min-width: 1100px)";

const styles = stylex.create({
	grid: {
		display: "grid",
		gridTemplateColumns: {
			default: "minmax(0, 680px)",
			[WIDE]: "180px minmax(0, 680px) 200px",
		},
		columnGap: spacingVars["--spacing-10"],
		justifyContent: "center",
		boxSizing: "border-box",
		maxWidth: "1200px",
		marginInline: "auto",
		paddingInline: {
			default: spacingVars["--spacing-4"],
			"@media (min-width: 900px)": spacingVars["--spacing-6"],
		},
		paddingBlockStart: spacingVars["--spacing-12"],
		paddingBlockEnd: spacingVars["--spacing-8"],
	},
	side: {
		display: { default: "none", [WIDE]: "block" },
	},
	sticky: {
		position: "sticky",
		// Clears the sticky top nav.
		top: `calc(${spacingVars["--spacing-12"]} + ${spacingVars["--spacing-4"]})`,
		paddingBlockStart: spacingVars["--spacing-2"],
	},
	main: { minWidth: 0 },
});

export interface ArticleLayoutProps {
	meta: ArticleMetaData;
	/** Right gutter: the table-of-contents island (rendered by the page). */
	toc?: ReactNode;
	/** The reading column. */
	children?: ReactNode;
}

/**
 * Three-column reading view: meta column, 680px body, table-of-contents gutter. The side columns
 * fold away below 1100px.
 */
export function ArticleLayout({ meta, toc, children }: ArticleLayoutProps) {
	return (
		<article {...stylex.props(styles.grid)}>
			<div className="reading-progress" aria-hidden="true" />
			<aside aria-label="Post details" {...stylex.props(styles.side)}>
				<div {...stylex.props(styles.sticky)}>
					<ArticleMeta meta={meta} />
				</div>
			</aside>
			<div {...stylex.props(styles.main)}>{children}</div>
			<aside {...stylex.props(styles.side)}>
				<div {...stylex.props(styles.sticky)}>{toc}</div>
			</aside>
		</article>
	);
}
