import { Link } from "@astryxdesign/core/Link";
import { Text } from "@astryxdesign/core/Text";
import { colorVars, spacingVars } from "@astryxdesign/core/theme/tokens.stylex";
import * as stylex from "@stylexjs/stylex";
import type { ReactNode } from "react";

import { DEFAULT_LOCALE, type Locale } from "../../i18n/locale";
import { pageStrings } from "../../i18n/page";
import { Cover, type CoverImage } from "../Cover";
import { keepNumbers } from "../format";
import { postCoverStyle, postSlugFromHref, postTitleStyle } from "../motion";
import { TagChips } from "../TagChips";
import type { ArticleLink } from "./types";

const MEDIUM = "@media (min-width: 640px)";

const styles = stylex.create({
	tags: { marginBlockStart: spacingVars["--spacing-10"] },
	list: {
		listStyle: "none",
		margin: 0,
		padding: 0,
		display: "flex",
		flexDirection: "column",
		gap: spacingVars["--spacing-2"],
	},
	all: { marginBlockStart: spacingVars["--spacing-3"] },
	discussion: { marginBlockStart: spacingVars["--spacing-10"] },
	pair: {
		display: "grid",
		gridTemplateColumns: { default: "minmax(0, 1fr)", [MEDIUM]: "repeat(2, minmax(0, 1fr))" },
		columnGap: spacingVars["--spacing-10"],
		marginBlockStart: "6rem",
		borderTopWidth: "1px",
		borderTopStyle: "solid",
		borderTopColor: colorVars["--color-border"],
	},
	post: {
		display: "flex",
		alignItems: "center",
		justifyContent: "space-between",
		gap: spacingVars["--spacing-5"],
		minWidth: 0,
		paddingBlock: spacingVars["--spacing-6"],
		color: {
			default: colorVars["--color-text-primary"],
			":hover": colorVars["--color-text-accent"],
		},
		textDecoration: "none",
		transitionProperty: "color",
		transitionDuration: "140ms",
	},
	picture: {
		position: "relative",
		flexShrink: 0,
		display: "block",
		width: "6rem",
		aspectRatio: "3 / 2",
	},
	words: {
		display: "flex",
		flexDirection: "column",
		gap: spacingVars["--spacing-0-5"],
		minWidth: 0,
	},
	label: { fontSize: "0.8125rem", lineHeight: 1.5, color: colorVars["--color-text-disabled"] },
	title: {
		fontSize: "1.0625rem",
		fontWeight: 540,
		lineHeight: 1.4,
		letterSpacing: "calc(var(--tracking) * -0.015em)",
		textWrap: "balance",
	},
});

/** What the article was about, once it has been read. */
export function ArticleTags({ tags }: { tags: ArticleLink[] }) {
	return tags.length > 0 ? (
		<div {...stylex.props(styles.tags)}>
			<TagChips items={tags} />
		</div>
	) : null;
}

export interface SeriesNavProps {
	locale?: Locale;
	series: ArticleLink;
	/** Every part in reading order. */
	parts: { title: string; href: string; isCurrent: boolean }[];
}

/** One line that says which part this is; the other parts are behind it. */
export function SeriesNav({ locale = DEFAULT_LOCALE, series, parts }: SeriesNavProps) {
	const t = pageStrings[locale].article;
	const part = parts.findIndex((p) => p.isCurrent) + 1;
	return (
		<nav aria-label={t.seriesNav} {...stylex.props(styles.discussion)}>
			<details className="more">
				<summary>{part > 0 ? t.partIn(part, parts.length, series.label) : series.label}</summary>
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
				<div {...stylex.props(styles.all)}>
					<Link href={series.href} color="secondary">
						{t.seeSeries} <span aria-hidden="true">&rarr;</span>
					</Link>
				</div>
			</details>
		</nav>
	);
}

export interface NextPost extends ArticleLink {
	image?: CoverImage;
}
export interface PrevNextProps {
	locale?: Locale;
	prev: NextPost | null;
	next: NextPost | null;
}

/** Previous / next post in publish order, with its picture if it has one. */
export function PrevNext({ locale = DEFAULT_LOCALE, prev, next }: PrevNextProps) {
	const t = pageStrings[locale].article;
	if (!prev && !next) {
		return null;
	}
	return (
		<nav aria-label={t.morePosts} {...stylex.props(styles.pair)}>
			{[
				{ post: next, label: t.next },
				{ post: prev, label: t.previous },
			].map(({ post, label }) => {
				if (!post) {
					return null;
				}
				const slug = postSlugFromHref(post.href);
				return (
					<a key={label} href={post.href} {...stylex.props(styles.post)}>
						<span {...stylex.props(styles.words)}>
							<span {...stylex.props(styles.label)}>{label}</span>
							<span style={postTitleStyle(slug)} {...stylex.props(styles.title)}>
								{keepNumbers(post.label)}
							</span>
						</span>
						{post.image ? (
							<span {...stylex.props(styles.picture)}>
								<Cover image={post.image} sizes="6rem" style={postCoverStyle(slug)} />
							</span>
						) : null}
					</a>
				);
			})}
		</nav>
	);
}

/** Frame for the emdash comments (rendered by the page): what was said, then a way to answer. */
export function CommentsSection({
	locale = DEFAULT_LOCALE,
	form,
	children,
}: {
	locale?: Locale;
	form?: ReactNode;
	children?: ReactNode;
}) {
	return (
		<section {...stylex.props(styles.discussion)}>
			{children}
			<details className="more more--form">
				<summary>{pageStrings[locale].article.comment}</summary>
				{form}
			</details>
		</section>
	);
}
