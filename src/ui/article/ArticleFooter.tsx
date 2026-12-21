import { Link } from "@astryxdesign/core/Link";
import { Text } from "@astryxdesign/core/Text";
import { colorVars, spacingVars } from "@astryxdesign/core/theme/tokens.stylex";
import * as stylex from "@stylexjs/stylex";
import type { ReactNode } from "react";

import { Cover, type CoverImage } from "../Cover";
import { keepNumbers } from "../format";
import { postCoverStyle, postSlugFromHref, postTitleStyle } from "../motion";
import type { ArticleLink } from "./types";

const styles = stylex.create({
	section: {
		position: "relative",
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
		gridTemplateColumns: {
			default: "minmax(0, 1fr)",
			"@media (min-width: 640px)": "repeat(2, minmax(0, 1fr))",
		},
		columnGap: spacingVars["--spacing-6"],
		rowGap: spacingVars["--spacing-4"],
		marginBlockStart: "7rem",
	},
	post: {
		display: "flex",
		flexDirection: "column",
		minWidth: 0,
		boxSizing: "border-box",
		padding: spacingVars["--spacing-2"],
		borderWidth: "1px",
		borderStyle: "solid",
		borderColor: colorVars["--color-border"],
		borderRadius: "14px",
		backgroundColor: colorVars["--color-background-card"],
		boxShadow: "var(--shadow-low)",
		color: colorVars["--color-text-primary"],
		textDecoration: "none",
	},
	picture: { position: "relative", display: "block", aspectRatio: "5 / 2" },
	words: {
		display: "flex",
		flexDirection: "column",
		gap: spacingVars["--spacing-0-5"],
		padding: spacingVars["--spacing-4"],
	},
	label: { fontSize: "0.8125rem", lineHeight: 1.5, color: colorVars["--color-text-disabled"] },
	title: {
		fontSize: "clamp(1.0625rem, 1rem + 0.4vw, 1.25rem)",
		fontWeight: 570,
		lineHeight: 1.35,
		letterSpacing: "-0.018em",
		textWrap: "balance",
	},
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
			<Link href={series.href} color="secondary" weight="medium">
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

export interface NextPost extends ArticleLink {
	image?: CoverImage;
}
export interface PrevNextProps {
	prev: NextPost | null;
	next: NextPost | null;
}

/** Previous / next post in publish order, each with its cover. */
export function PrevNext({ prev, next }: PrevNextProps) {
	if (!prev && !next) {
		return null;
	}
	return (
		<nav aria-label="More posts" {...stylex.props(styles.pair)}>
			{[
				{ post: next, label: "Next" },
				{ post: prev, label: "Previous" },
			].map(({ post, label }) => {
				if (!post) {
					return null;
				}
				const slug = postSlugFromHref(post.href);
				return (
					<a key={label} href={post.href} data-cover-host data-lit {...stylex.props(styles.post)}>
						<span {...stylex.props(styles.picture)}>
							<Cover seed={slug ?? post.label} image={post.image} style={postCoverStyle(slug)} />
						</span>
						<span {...stylex.props(styles.words)}>
							<span {...stylex.props(styles.label)}>{label}</span>
							<span style={postTitleStyle(slug)} {...stylex.props(styles.title)}>
								{keepNumbers(post.label)}
							</span>
						</span>
					</a>
				);
			})}
		</nav>
	);
}

/** Frame for the emdash comments (rendered by the page, passed as children). */
export function CommentsSection({ children }: { children?: ReactNode }) {
	return <section {...stylex.props(styles.section)}>{children}</section>;
}
