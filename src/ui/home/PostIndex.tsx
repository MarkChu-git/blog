import { colorVars, spacingVars } from "@astryxdesign/core/theme/tokens.stylex";
import * as stylex from "@stylexjs/stylex";

import { Cover, type CoverImage } from "../Cover";
import { DateLabel } from "../DateLabel";
import type { Entry } from "../EntryList";
import { keepNumbers } from "../format";
import { postCoverStyle, postSlugFromHref, postTitleStyle } from "../motion";
import { TagChips, type Chip } from "../TagChips";

const MEDIUM = "@media (min-width: 640px)";
const WIDE = "@media (min-width: 1000px)";

const styles = stylex.create({
	list: {
		listStyle: "none",
		margin: 0,
		padding: 0,
		display: "flex",
		flexDirection: "column",
		// The rows carry their own padding for the highlight; keep the first and last on the grid.
		marginBlock: `calc(-1 * ${spacingVars["--spacing-4"]})`,
	},
	row: {
		position: "relative",
		display: "grid",
		alignItems: "start",
		gridTemplateColumns: {
			default: "5rem minmax(0, 1fr)",
			[MEDIUM]: "9rem minmax(0, 1fr)",
			[WIDE]: "10rem minmax(0, 1fr) 8rem",
		},
		gridTemplateRows: { default: "auto 1fr", [WIDE]: "auto" },
		columnGap: { default: spacingVars["--spacing-4"], [MEDIUM]: spacingVars["--spacing-6"] },
		rowGap: spacingVars["--spacing-1"],
		paddingBlock: spacingVars["--spacing-4"],
	},
	// The newest post on the writing page, at three times the size.
	leadRow: {
		alignItems: { default: "start", [MEDIUM]: "end" },
		gridTemplateColumns: {
			default: "minmax(0, 1fr)",
			[MEDIUM]: "minmax(0, 7fr) minmax(0, 5fr)",
		},
		gridTemplateRows: { default: "auto", [MEDIUM]: "1fr auto" },
		rowGap: { default: spacingVars["--spacing-3"], [MEDIUM]: spacingVars["--spacing-2"] },
		marginBlockEnd: spacingVars["--spacing-8"],
	},
	picture: {
		position: "relative",
		display: "block",
		aspectRatio: "3 / 2",
		gridColumn: 1,
		gridRow: { default: "1 / span 2", [WIDE]: 1 },
	},
	leadPicture: { gridRow: { default: 1, [MEDIUM]: "1 / span 2" } },
	text: {
		display: "flex",
		flexDirection: "column",
		alignItems: "flex-start",
		gap: spacingVars["--spacing-1"],
		minWidth: 0,
		maxWidth: "42rem",
	},
	meta: {
		display: "flex",
		flexWrap: "wrap",
		columnGap: spacingVars["--spacing-3"],
		fontSize: "0.875rem",
		lineHeight: 1.5,
		fontVariantNumeric: "tabular-nums",
		color: colorVars["--color-text-disabled"],
	},
	// Beside the title on a wide screen, above it otherwise.
	metaRow: {
		gridColumn: { default: 2, [WIDE]: 3 },
		gridRow: 1,
		flexDirection: { default: "row", [WIDE]: "column" },
		alignItems: { default: "baseline", [WIDE]: "flex-end" },
		paddingBlockStart: { default: 0, [WIDE]: "0.25rem" },
	},
	leadMeta: { gridColumn: { default: 1, [MEDIUM]: 2 }, gridRow: { default: 2, [MEDIUM]: 1 } },
	textRow: { gridColumn: 2, gridRow: { default: 2, [WIDE]: 1 } },
	leadText: { gridColumn: { default: 1, [MEDIUM]: 2 }, gridRow: { default: 3, [MEDIUM]: 2 } },
	title: {
		margin: 0,
		fontFamily: "var(--font-family-heading)",
		fontSize: { default: "1.0625rem", [MEDIUM]: "1.25rem" },
		lineHeight: 1.35,
		fontWeight: 570,
		letterSpacing: "-0.018em",
		textWrap: "balance",
	},
	leadTitle: {
		fontSize: "clamp(1.5rem, 1.2rem + 1.4vw, 2.25rem)",
		lineHeight: 1.15,
		letterSpacing: "-0.028em",
	},
	mark: { fontWeight: 500, color: colorVars["--color-text-accent"] },
	link: {
		color: "inherit",
		textDecoration: "none",
		// Stretch the link over the whole row so the row is one click target.
		"::after": { content: '""', position: "absolute", inset: 0 },
	},
	tags: {
		// Sit above the row-wide link overlay so chips stay clickable.
		position: "relative",
		width: "fit-content",
		marginBlockStart: spacingVars["--spacing-1"],
	},
	summary: {
		margin: 0,
		fontSize: "0.9375rem",
		lineHeight: 1.6,
		color: colorVars["--color-text-secondary"],
		textWrap: "pretty",
	},
});

export interface IndexEntry extends Entry {
	/** The post's own picture; without one the cover is drawn from its slug. */
	image?: CoverImage;
	tags?: Chip[];
	/** Minutes. */
	readingTime?: number;
	/** A label before the date, e.g. "Part 2". */
	mark?: string;
}

/** Writing as an index: each post's cover, its title and excerpt, and when it was written. */
export function PostIndex({
	entries,
	level = 3,
	ordered = false,
	lead = false,
}: {
	entries: IndexEntry[];
	/** Heading level of the titles: 2 under a page's h1, 3 under a section's h2. */
	level?: 2 | 3;
	/** The order matters (the parts of a series). */
	ordered?: boolean;
	/** Give the first entry a large cover. */
	lead?: boolean;
}) {
	const Title = level === 2 ? "h2" : "h3";
	const List = ordered ? "ol" : "ul";
	return (
		<div data-glide>
			<List {...stylex.props(styles.list)}>
				{entries.map((e, i) => {
					const slug = postSlugFromHref(e.href);
					const isLead = lead && i === 0;
					return (
						<li
							key={e.href ?? i}
							data-glide-item
							data-cover-host
							data-reveal={isLead ? undefined : ""}
							{...stylex.props(styles.row, isLead && styles.leadRow)}
						>
							<span {...stylex.props(styles.picture, isLead && styles.leadPicture)}>
								<Cover
									seed={slug ?? e.title ?? String(i)}
									image={e.image}
									style={postCoverStyle(slug)}
								/>
							</span>
							<div {...stylex.props(styles.text, isLead ? styles.leadText : styles.textRow)}>
								<Title
									style={postTitleStyle(slug)}
									{...stylex.props(styles.title, isLead && styles.leadTitle)}
								>
									{e.href ? (
										<a href={e.href} {...stylex.props(styles.link)}>
											{e.title ? keepNumbers(e.title) : null}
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
							<div {...stylex.props(styles.meta, isLead ? styles.leadMeta : styles.metaRow)}>
								{e.mark ? <span {...stylex.props(styles.mark)}>{e.mark}</span> : null}
								<DateLabel date={e.date} />
								{e.readingTime ? <span>{e.readingTime} min</span> : null}
							</div>
						</li>
					);
				})}
			</List>
		</div>
	);
}
