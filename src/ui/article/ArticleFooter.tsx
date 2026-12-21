import { Link } from "@astryxdesign/core/Link";
import { Text } from "@astryxdesign/core/Text";
import { colorVars, spacingVars } from "@astryxdesign/core/theme/tokens.stylex";
import * as stylex from "@stylexjs/stylex";
import type { ReactNode } from "react";

import type { ArticleLink } from "./types";

const styles = stylex.create({
	section: {
		marginBlockStart: spacingVars["--spacing-12"],
		paddingBlockStart: spacingVars["--spacing-6"],
		borderTopWidth: "1px",
		borderTopStyle: "solid",
		borderTopColor: colorVars["--color-border"],
	},
	list: {
		listStyle: "none",
		margin: 0,
		padding: 0,
		display: "flex",
		flexDirection: "column",
		gap: spacingVars["--spacing-2"],
		marginBlockStart: spacingVars["--spacing-3"],
	},
	pair: {
		display: "grid",
		gridTemplateColumns: "1fr 1fr",
		gap: spacingVars["--spacing-4"],
	},
	link: {
		display: "flex",
		flexDirection: "column",
		gap: spacingVars["--spacing-1"],
		textDecoration: "none",
		minWidth: 0,
		color: {
			default: colorVars["--color-text-primary"],
			":hover": colorVars["--color-text-accent"],
			":focus-visible": colorVars["--color-text-accent"],
		},
	},
	next: { gridColumn: 2, textAlign: "end" },
});

export interface SeriesNavProps {
	series: ArticleLink;
	/** Every part in reading order. */
	parts: { title: string; href: string; isCurrent: boolean }[];
}

/** "Part X of N" list for posts that belong to a series. */
export function SeriesNav({ series, parts }: SeriesNavProps) {
	return (
		<nav aria-label="Series navigation" {...stylex.props(styles.section)}>
			<Link href={series.href} color="secondary" size="xsm" weight="medium">
				{series.label}
			</Link>
			<ol {...stylex.props(styles.list)}>
				{parts.map((p, i) => (
					<li key={p.href}>
						{p.isCurrent ? (
							<span aria-current="page">
								<Text weight="medium">
									{i + 1}. {p.title}
								</Text>
							</span>
						) : (
							<Link href={p.href} color="secondary">
								{i + 1}. {p.title}
							</Link>
						)}
					</li>
				))}
			</ol>
		</nav>
	);
}

export interface PrevNextProps {
	prev: ArticleLink | null;
	next: ArticleLink | null;
}

/** Previous / next post in publish order. */
export function PrevNext({ prev, next }: PrevNextProps) {
	if (!prev && !next) {
		return null;
	}
	return (
		<nav aria-label="More posts" {...stylex.props(styles.section, styles.pair)}>
			{prev ? (
				<a href={prev.href} {...stylex.props(styles.link)}>
					<Text size="xsm" weight="medium" color="disabled">
						Previous
					</Text>
					<Text weight="medium" color="inherit">
						{prev.label}
					</Text>
				</a>
			) : null}
			{next ? (
				<a href={next.href} {...stylex.props(styles.link, styles.next)}>
					<Text size="xsm" weight="medium" color="disabled">
						Next
					</Text>
					<Text weight="medium" color="inherit">
						{next.label}
					</Text>
				</a>
			) : null}
		</nav>
	);
}

/** Frame for the emdash comments (rendered by the page, passed as children). */
export function CommentsSection({ children }: { children?: ReactNode }) {
	return <section {...stylex.props(styles.section)}>{children}</section>;
}
