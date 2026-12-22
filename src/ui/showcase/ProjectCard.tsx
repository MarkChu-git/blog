import { Heading } from "@astryxdesign/core/Heading";
import { Text } from "@astryxdesign/core/Text";
import { colorVars, spacingVars } from "@astryxdesign/core/theme/tokens.stylex";
import * as stylex from "@stylexjs/stylex";

import { Cover } from "../Cover";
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
		borderWidth: "1px",
		borderStyle: "solid",
		borderColor: {
			default: colorVars["--color-border"],
			":hover": colorVars["--color-border-emphasized"],
		},
		transitionProperty: "border-color",
		transitionDuration: "160ms",
		borderRadius: "14px",
		backgroundColor: colorVars["--color-background-card"],
		boxShadow: "var(--shadow-low)",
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
		gap: spacingVars["--spacing-4"],
	},
	title: {
		fontSize: "1.1875rem",
		lineHeight: 1.35,
		letterSpacing: "-0.017em",
	},
	summary: { maxWidth: "34rem" },
});

export interface ProjectCardProps {
	title: string;
	href: string;
	summary?: string | null;
	stage?: string | null;
	image?: ShowcaseImage;
}

/** One project: its picture if it has one, title and stage, summary. The links are on its page. */
export function ProjectCard({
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
					<Cover image={image} style={projectMediaStyle(slug)} />
				</div>
			) : null}
			<div {...stylex.props(styles.words)}>
				<div {...stylex.props(styles.head)}>
					<div style={projectTitleStyle(slug)}>
						<Heading level={level} weight="semibold" xstyle={styles.title}>
							<a href={href} {...stylex.props(styles.titleLink)}>
								{title}
							</a>
						</Heading>
					</div>
					<StageBadge stage={stage} />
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
	projects,
	level = 2,
}: {
	projects: ProjectCardProps[];
	/** Heading level of the titles: 2 under a page's h1, 3 under a section's h2. */
	level?: 2 | 3;
}) {
	return (
		<ul {...stylex.props(styles.grid, projects.some((p) => p.image) && styles.mixed)}>
			{projects.map((p) => (
				<li key={p.href}>
					<ProjectCard {...p} level={level} />
				</li>
			))}
		</ul>
	);
}
