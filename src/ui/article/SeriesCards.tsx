import { Heading } from "@astryxdesign/core/Heading";
import { Text } from "@astryxdesign/core/Text";
import { colorVars, spacingVars } from "@astryxdesign/core/theme/tokens.stylex";
import * as stylex from "@stylexjs/stylex";

import { DEFAULT_LOCALE, type Locale } from "../../i18n/locale";
import { pageStrings } from "../../i18n/page";
import { Glow } from "../Glow";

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
	card: {
		display: "flex",
		flexDirection: "column",
		justifyContent: "space-between",
		gap: spacingVars["--spacing-6"],
		height: "100%",
		minWidth: 0,
		boxSizing: "border-box",
		padding: spacingVars["--spacing-6"],
		paddingBlockEnd: spacingVars["--spacing-3"],
	},
	words: { display: "flex", flexDirection: "column", gap: spacingVars["--spacing-2"] },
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
	parts: { listStyle: "none", margin: 0, padding: 0 },
	part: {
		borderBlockStartWidth: "1px",
		borderBlockStartStyle: "solid",
		borderBlockStartColor: colorVars["--color-border"],
	},
	partLink: {
		display: "grid",
		gridTemplateColumns: "1.75rem minmax(0, 1fr)",
		alignItems: "baseline",
		paddingBlock: spacingVars["--spacing-3"],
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
	parts: { title: string; href: string }[];
}

/** One series as a small table of contents: what it is about, and the posts in it. */
function SeriesCard({
	title,
	href,
	description,
	parts,
	level,
	locale,
}: SeriesCardProps & { level: 2 | 3; locale: Locale }) {
	const t = pageStrings[locale];
	// A line for one last post says less than its title.
	const shown = parts.length > SHOWN + 1 ? parts.slice(0, SHOWN) : parts;
	const rest = parts.length - shown.length;
	return (
		<article data-series-card {...stylex.props(styles.card)}>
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
					<Text color="secondary" textWrap="pretty" xstyle={styles.description}>
						{description}
					</Text>
				) : null}
			</div>
			<ol {...stylex.props(styles.parts)}>
				{shown.map((part, i) => (
					<li key={part.href} {...stylex.props(styles.part)}>
						<a href={part.href} {...stylex.props(styles.link, styles.partLink)}>
							<span aria-hidden="true" {...stylex.props(styles.number)}>
								{i + 1}
							</span>
							<span>{part.title}</span>
						</a>
					</li>
				))}
				{rest > 0 ? (
					<li {...stylex.props(styles.part)}>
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
	return (
		<ul {...stylex.props(styles.grid)}>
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
