import { colorVars, spacingVars } from "@astryxdesign/core/theme/tokens.stylex";
import * as stylex from "@stylexjs/stylex";

import { DEFAULT_LOCALE, type Locale } from "../../i18n/locale";
import { pageStrings } from "../../i18n/page";
import { Cover, type CoverImage } from "../../ui/Cover";
import { DateLabel } from "../../ui/DateLabel";
import type { Entry } from "../../ui/EntryList";
import { keepNumbers } from "../../ui/format";
import { postCoverStyle, postSlugFromHref, postTitleStyle } from "../../ui/motion";

const MEDIUM = "@media (min-width: 640px)";
/** From here up there is room for the preview, and the thumbnails in the rows go. */
const WIDE = "@media (min-width: 1000px)";

const styles = stylex.create({
	index: {
		display: "grid",
		gridTemplateColumns: { default: "minmax(0, 1fr)", [WIDE]: "minmax(0, 1fr) 22rem" },
		columnGap: "5rem",
	},
	plain: { gridTemplateColumns: "minmax(0, 1fr)" },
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
		display: "flex",
		alignItems: "center",
		justifyContent: "space-between",
		columnGap: spacingVars["--spacing-6"],
		paddingBlock: spacingVars["--spacing-4"],
	},
	text: {
		flexGrow: 1,
		minWidth: 0,
		display: "flex",
		flexDirection: { default: "column", [MEDIUM]: "row" },
		alignItems: { default: "flex-start", [MEDIUM]: "baseline" },
		justifyContent: "space-between",
		columnGap: spacingVars["--spacing-6"],
		rowGap: spacingVars["--spacing-0-5"],
	},
	title: {
		margin: 0,
		fontFamily: "var(--font-family-heading)",
		fontSize: { default: "1.0625rem", [MEDIUM]: "1.1875rem" },
		lineHeight: 1.4,
		fontWeight: 540,
		letterSpacing: "calc(var(--tracking) * -0.017em)",
		textWrap: "balance",
	},
	link: {
		color: "inherit",
		textDecoration: "none",
		// Stretch the link over the whole row so the row is one click target.
		"::after": { content: '""', position: "absolute", inset: 0 },
	},
	mark: { fontSize: "0.875rem", whiteSpace: "nowrap", color: colorVars["--color-text-disabled"] },
	thumb: {
		position: "relative",
		flexShrink: 0,
		display: { default: "block", [WIDE]: "none" },
		width: "5.25rem",
		aspectRatio: "3 / 2",
	},
	// The previews lie on top of each other, so the column is as high as the highest from the start.
	previews: {
		display: { default: "none", [WIDE]: "grid" },
		alignSelf: "start",
		position: "sticky",
		top: "6.5rem",
	},
	preview: {
		gridArea: "1 / 1",
		display: "flex",
		flexDirection: "column",
		gap: spacingVars["--spacing-4"],
	},
	picture: { position: "relative", display: "block", aspectRatio: "3 / 2" },
	summary: {
		margin: 0,
		fontSize: "0.9375rem",
		lineHeight: 1.6,
		color: colorVars["--color-text-secondary"],
		textWrap: "var(--running-wrap)",
	},
	// Without a picture the first line is level with the title of the first row.
	alone: { paddingBlockStart: spacingVars["--spacing-0-5"] },
	time: { fontSize: "0.875rem", lineHeight: 1.5, color: colorVars["--color-text-disabled"] },
});

export interface IndexEntry extends Entry {
	/** The post's own picture, if it has one. */
	image?: CoverImage;
	/** Minutes. */
	readingTime?: number;
	/** Shown in place of the date, e.g. "Part 2". */
	mark?: string;
}

const previewId = (slug: string | null) => (slug ? `about-${slug}` : undefined);

/** What a row holds back until it is pointed at: the picture, the excerpt, how long it takes. */
function Preview({ entry, first, locale }: { entry: IndexEntry; first: boolean; locale: Locale }) {
	const slug = postSlugFromHref(entry.href);
	return (
		<div
			data-preview
			data-active={first ? "" : undefined}
			style={{ "--cover-name": postCoverStyle(slug)?.viewTransitionName }}
			{...stylex.props(styles.preview)}
		>
			{entry.image ? (
				<span {...stylex.props(styles.picture)}>
					<Cover image={entry.image} sizes="22rem" />
				</span>
			) : null}
			{entry.summary ? (
				<p id={previewId(slug)} {...stylex.props(styles.summary, !entry.image && styles.alone)}>
					{entry.summary}
				</p>
			) : null}
			{entry.readingTime ? (
				<span {...stylex.props(styles.time)}>{pageStrings[locale].minRead(entry.readingTime)}</span>
			) : null}
		</div>
	);
}

/**
 * Writing as an index: a title and a date per row. The picture and excerpt of the row under the
 * pointer (or with the focus) show beside the list; src/scripts/motion.ts moves them along. On a
 * narrow screen a picture is a thumbnail beside its title.
 */
export function PostIndex({
	entries,
	level = 3,
	ordered = false,
	locale = DEFAULT_LOCALE,
}: {
	entries: IndexEntry[];
	/** Heading level of the titles: 2 under a page's h1, 3 under a section's h2. */
	level?: 2 | 3;
	/** The order matters (the parts of a series). */
	ordered?: boolean;
	locale?: Locale;
}) {
	const Title = level === 2 ? "h2" : "h3";
	const List = ordered ? "ol" : "ul";
	const hasPreviews = entries.some((e) => e.image ?? e.summary);
	return (
		<div data-index {...stylex.props(styles.index, !hasPreviews && styles.plain)}>
			<div data-glide>
				<List {...stylex.props(styles.list)}>
					{entries.map((e, i) => {
						const slug = postSlugFromHref(e.href);
						return (
							<li key={e.href ?? i} data-glide-item {...stylex.props(styles.row)}>
								<div {...stylex.props(styles.text)}>
									<Title style={postTitleStyle(slug)} {...stylex.props(styles.title)}>
										{e.href ? (
											<a
												href={e.href}
												aria-describedby={e.summary ? previewId(slug) : undefined}
												{...stylex.props(styles.link)}
											>
												{e.title ? keepNumbers(e.title) : null}
											</a>
										) : (
											e.title
										)}
									</Title>
									{e.mark ? (
										<span {...stylex.props(styles.mark)}>{e.mark}</span>
									) : (
										<DateLabel date={e.date} locale={locale} />
									)}
								</div>
								{e.image ? (
									<span {...stylex.props(styles.thumb)}>
										<Cover image={e.image} sizes="5.25rem" style={postCoverStyle(slug)} />
									</span>
								) : null}
							</li>
						);
					})}
				</List>
			</div>
			{hasPreviews ? (
				<div aria-hidden="true" {...stylex.props(styles.previews)}>
					{entries.map((e, i) => (
						<Preview key={e.href ?? i} entry={e} first={i === 0} locale={locale} />
					))}
				</div>
			) : null}
		</div>
	);
}
