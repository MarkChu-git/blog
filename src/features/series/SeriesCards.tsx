import { Heading } from "@astryxdesign/core/Heading";
import { Text } from "@astryxdesign/core/Text";
import { colorVars, spacingVars } from "@astryxdesign/core/theme/tokens.stylex";
import * as stylex from "@stylexjs/stylex";

import { DEFAULT_LOCALE, type Locale } from "../../i18n/locale";
import { pageStrings } from "../../i18n/page";
import { Cover, type CoverImage } from "../../ui/Cover";
import { Glow } from "../../ui/Glow";
import { seriesCoverStyle } from "../../ui/motion";
import { running } from "../../ui/running";

/** How many titles a card lists. The rest are on the page of the series. */
const SHOWN = 4;

const styles = stylex.create({
	grid: {
		listStyle: "none",
		margin: 0,
		padding: 0,
		display: "grid",
		// One series alone takes the whole width.
		gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 24rem), 1fr))",
		gap: spacingVars["--spacing-6"],
	},
	cell: { display: "grid", minWidth: 0 },
	// A card without a picture next to one with a picture is not stretched to its height.
	mixed: { alignItems: "start" },
	card: {
		display: "flex",
		flexDirection: "column",
		height: "100%",
		minWidth: 0,
		boxSizing: "border-box",
		padding: spacingVars["--spacing-2"],
	},
	media: { position: "relative", aspectRatio: "2 / 1" },
	words: {
		display: "flex",
		flexDirection: "column",
		gap: spacingVars["--spacing-2"],
		padding: spacingVars["--spacing-4"],
	},
	head: {
		display: "flex",
		alignItems: "baseline",
		justifyContent: "space-between",
		// With very large text the count goes under the title.
		flexWrap: "wrap",
		columnGap: spacingVars["--spacing-4"],
	},
	name: { flex: "1 1 8rem", minWidth: 0, overflowWrap: "anywhere" },
	title: {
		fontSize: "1.375rem",
		lineHeight: 1.3,
		letterSpacing: "calc(var(--tracking) * -0.022em)",
	},
	link: {
		color: { default: "inherit", ":hover": colorVars["--color-text-accent"] },
		textDecoration: "none",
		transitionProperty: "color",
		transitionDuration: "120ms",
	},
	description: { maxWidth: "34rem" },
	// One block, read from top to bottom: no lines between the titles.
	parts: {
		listStyle: "none",
		margin: 0,
		// The rows have air of their own: with more, the card is deeper under the last title than
		// beside it.
		padding: 0,
		paddingInline: spacingVars["--spacing-4"],
	},
	partLink: {
		display: "grid",
		gridTemplateColumns: "1.5rem minmax(0, 1fr)",
		alignItems: "baseline",
		paddingBlock: "0.4375rem",
		fontSize: "0.9375rem",
		lineHeight: 1.45,
	},
	number: { color: colorVars["--color-text-disabled"], fontVariantNumeric: "tabular-nums" },
	more: { color: colorVars["--color-text-secondary"] },
});

export interface SeriesCardProps {
	title: string;
	href: string;
	description?: string;
	/** Its picture, if it was given one in the admin. */
	image?: CoverImage;
	parts: { title: string; href: string }[];
}

/** One series: its picture if it has one, what it is about, and a table of contents. */
function SeriesCard({
	title,
	href,
	description,
	image,
	parts,
	level,
	locale,
}: SeriesCardProps & { level: 2 | 3; locale: Locale }) {
	const t = pageStrings[locale];
	// A line for one last post says less than its title.
	const shown = parts.length > SHOWN + 1 ? parts.slice(0, SHOWN) : parts;
	const rest = parts.length - shown.length;
	return (
		<article data-cover-host data-series-card {...stylex.props(styles.card)}>
			{image ? (
				<div {...stylex.props(styles.media)}>
					<Cover
						image={image}
						keycap
						sizes="(min-width: 1250px) 590px, (min-width: 840px) 48vw, 92vw"
						style={seriesCoverStyle(href.slice(href.lastIndexOf("/") + 1))}
					/>
				</div>
			) : null}
			<div {...stylex.props(styles.words)}>
				<div {...stylex.props(styles.head)}>
					<div {...stylex.props(styles.name)}>
						<Heading level={level} weight="semibold" xstyle={styles.title}>
							<a href={href} {...stylex.props(styles.link)}>
								{title}
							</a>
						</Heading>
					</div>
					<Text size="sm" color="secondary">
						{t.postCount(parts.length)}
					</Text>
				</div>
				{description ? (
					<Text color="secondary" style={running} xstyle={styles.description}>
						{description}
					</Text>
				) : null}
			</div>
			<ol {...stylex.props(styles.parts)}>
				{shown.map((part, i) => (
					<li key={part.href}>
						<a href={part.href} {...stylex.props(styles.link, styles.partLink)}>
							<span aria-hidden="true" {...stylex.props(styles.number)}>
								{i + 1}
							</span>
							<span>{part.title}</span>
						</a>
					</li>
				))}
				{rest > 0 ? (
					<li>
						<a href={href} {...stylex.props(styles.link, styles.partLink)}>
							<span />
							<span {...stylex.props(styles.more)}>{t.series.more(rest)}</span>
						</a>
					</li>
				) : null}
			</ol>
		</article>
	);
}

/** Series side by side. */
export function SeriesCards({
	series,
	level = 2,
	locale = DEFAULT_LOCALE,
}: {
	series: SeriesCardProps[];
	/** Heading level of the titles: 2 under a page's h1, 3 under a section's h2. */
	level?: 2 | 3;
	locale?: Locale;
}) {
	const isMixed = series.some((s) => s.image) && series.some((s) => !s.image);
	return (
		<ul {...stylex.props(styles.grid, isMixed && styles.mixed)}>
			{series.map((s) => (
				<li key={s.href} {...stylex.props(styles.cell)}>
					<Glow>
						<SeriesCard {...s} level={level} locale={locale} />
					</Glow>
				</li>
			))}
		</ul>
	);
}
