import { colorVars, spacingVars } from "@astryxdesign/core/theme/tokens.stylex";
import * as stylex from "@stylexjs/stylex";

import type { Entry } from "../EntryList";
import { MonoDate } from "../MonoDate";
import { postSlugFromHref, postTitleStyle } from "../motion";
import { TagChips, type Chip } from "../TagChips";

const styles = stylex.create({
	list: {
		listStyle: "none",
		margin: 0,
		padding: 0,
		display: "flex",
		flexDirection: "column",
	},
	row: {
		position: "relative",
		display: "grid",
		gridTemplateColumns: { default: "1fr", "@media (min-width: 640px)": "6.75rem 1fr" },
		columnGap: spacingVars["--spacing-4"],
		rowGap: spacingVars["--spacing-1"],
		paddingBlock: spacingVars["--spacing-4"],
	},
	date: { paddingBlockStart: "0.3em" },
	title: {
		margin: 0,
		fontSize: "1.0625rem",
		lineHeight: 1.35,
		fontWeight: 600,
		letterSpacing: "-0.012em",
		textWrap: "balance",
	},
	link: {
		color: {
			default: colorVars["--color-text-primary"],
			":hover": colorVars["--color-text-accent"],
		},
		textDecoration: "none",
		transitionProperty: "color",
		transitionDuration: "120ms",
		// Stretch the link over the whole row so the row is one click target.
		"::after": { content: '""', position: "absolute", inset: 0 },
	},
	tags: {
		// Sit above the row-wide link overlay so chips stay clickable.
		position: "relative",
		marginBlockStart: spacingVars["--spacing-2"],
	},
	summary: {
		margin: 0,
		marginBlockStart: spacingVars["--spacing-1"],
		fontSize: "0.9375rem",
		lineHeight: 1.55,
		color: colorVars["--color-text-secondary"],
		textWrap: "pretty",
	},
});

/**
 * Writing as an index: date in the margin, title and a line of excerpt. Reads like a table of
 * contents of one person's writing, not a feed of cards.
 */
export function PostIndex({
	entries,
	level = 3,
}: {
	entries: (Entry & { tags?: Chip[] })[];
	/** Heading level of the titles: 2 under a page's h1, 3 under a section's h2. */
	level?: 2 | 3;
}) {
	const Title = level === 2 ? "h2" : "h3";
	return (
		<div data-glide>
			<ul {...stylex.props(styles.list)}>
				{entries.map((e, i) => (
					<li key={e.href ?? i} data-glide-item data-reveal {...stylex.props(styles.row)}>
						<div {...stylex.props(styles.date)}>
							<MonoDate date={e.date} />
						</div>
						<div>
							<Title
								style={postTitleStyle(postSlugFromHref(e.href))}
								{...stylex.props(styles.title)}
							>
								{e.href ? (
									<a href={e.href} {...stylex.props(styles.link)}>
										{e.title}
									</a>
								) : (
									e.title
								)}
							</Title>
							{e.summary ? <p {...stylex.props(styles.summary)}>{e.summary}</p> : null}
							{e.tags && e.tags.length > 0 ? (
								<div {...stylex.props(styles.tags)}>
									<TagChips items={e.tags} />
								</div>
							) : null}
						</div>
					</li>
				))}
			</ul>
		</div>
	);
}
