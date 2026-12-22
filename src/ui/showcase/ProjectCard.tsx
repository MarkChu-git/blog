import { Heading } from "@astryxdesign/core/Heading";
import { Text } from "@astryxdesign/core/Text";
import { colorVars, spacingVars } from "@astryxdesign/core/theme/tokens.stylex";
import * as stylex from "@stylexjs/stylex";

import type { Locale } from "../../i18n/locale";
import { Cover } from "../Cover";
import { Glow } from "../Glow";
import { projectMediaStyle, projectSlugFromHref, projectTitleStyle } from "../motion";
import type { ShowcaseImage } from "./media";
import { StageBadge } from "./StageBadge";

const styles = stylex.create({
	grid: {
		listStyle: "none",
		margin: 0,
		padding: 0,
		display: "grid",
		gridTemplateColumns: {
			default: "minmax(0, 1fr)",
			"@media (min-width: 640px)": "repeat(2, minmax(0, 1fr))",
		},
		columnGap: spacingVars["--spacing-6"],
		rowGap: spacingVars["--spacing-6"],
	},
	cell: { display: "grid", minWidth: 0 },
	// A card without a picture next to one with a picture is not stretched to its height.
	mixed: { alignItems: "start" },
	card: {
		position: "relative",
		display: "flex",
		flexDirection: "column",
		height: "100%",
		minWidth: 0,
		boxSizing: "border-box",
		padding: spacingVars["--spacing-2"],
	},
	media: { position: "relative", aspectRatio: "16 / 9" },
	words: {
		display: "flex",
		flexDirection: "column",
		gap: spacingVars["--spacing-1"],
		padding: spacingVars["--spacing-4"],
	},
	// The title link stretches over the whole card so the card is one target.
	titleLink: {
		color: "inherit",
		textDecoration: "none",
		outline: "none",
		"::after": {
			content: '""',
			position: "absolute",
			// Over the card's border too.
			inset: "-1px",
			zIndex: 1,
			borderRadius: "14px",
			outlineOffset: "3px",
		},
		":focus-visible::after": {
			outlineWidth: "2px",
			outlineStyle: "solid",
			outlineColor: colorVars["--color-icon-accent"],
		},
	},
	head: {
		display: "flex",
		alignItems: "baseline",
		justifyContent: "space-between",
		// With very large text the stage goes under the title.
		flexWrap: "wrap",
		columnGap: spacingVars["--spacing-4"],
	},
	name: { flex: "1 1 8rem", minWidth: 0, overflowWrap: "anywhere" },
	title: {
		fontSize: "1.1875rem",
		lineHeight: 1.35,
		letterSpacing: "calc(var(--tracking) * -0.017em)",
	},
	summary: { maxWidth: "34rem" },
});

export interface ProjectCardProps {
	locale?: Locale;
	title: string;
	href: string;
	summary?: string | null;
	stage?: string | null;
	image?: ShowcaseImage;
}

/** One project: its picture if it has one, title and stage, summary. The links are on its page. */
export function ProjectCard({
	locale,
	title,
	href,
	summary,
	stage,
	image,
	level = 2,
}: ProjectCardProps & { level?: 2 | 3 }) {
	const slug = projectSlugFromHref(href);
	return (
		<article data-cover-host data-project-card {...stylex.props(styles.card)}>
			{image ? (
				<div {...stylex.props(styles.media)}>
					<Cover
						image={image}
						sizes="(min-width: 1250px) 590px, (min-width: 640px) 48vw, 92vw"
						style={projectMediaStyle(slug)}
					/>
				</div>
			) : null}
			<div {...stylex.props(styles.words)}>
				<div {...stylex.props(styles.head)}>
					<div {...stylex.props(styles.name)} style={projectTitleStyle(slug)}>
						<Heading level={level} weight="semibold" xstyle={styles.title}>
							<a href={href} {...stylex.props(styles.titleLink)}>
								{title}
							</a>
						</Heading>
					</div>
					<StageBadge stage={stage} locale={locale} />
				</div>
				{summary ? (
					<Text color="secondary" textWrap="pretty" xstyle={styles.summary}>
						{summary}
					</Text>
				) : null}
			</div>
		</article>
	);
}

/** Projects side by side. */
export function ProjectCards({
	locale,
	projects,
	level = 2,
}: {
	locale?: Locale;
	projects: ProjectCardProps[];
	/** Heading level of the titles: 2 under a page's h1, 3 under a section's h2. */
	level?: 2 | 3;
}) {
	return (
		<ul {...stylex.props(styles.grid, projects.some((p) => p.image) && styles.mixed)}>
			{projects.map((p) => (
				<li key={p.href} {...stylex.props(styles.cell)}>
					<Glow>
						<ProjectCard {...p} locale={locale} level={level} />
					</Glow>
				</li>
			))}
		</ul>
	);
}
