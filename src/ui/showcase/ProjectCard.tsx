import { Heading } from "@astryxdesign/core/Heading";
import { Link } from "@astryxdesign/core/Link";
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
		borderColor: colorVars["--color-border"],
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
	links: {
		position: "relative",
		zIndex: 2,
		width: "fit-content",
		display: "flex",
		gap: spacingVars["--spacing-4"],
		paddingBlockStart: spacingVars["--spacing-1"],
	},
});

export interface ProjectCardProps {
	title: string;
	href: string;
	summary?: string | null;
	stage?: string | null;
	image?: ShowcaseImage;
	urlHref?: string;
	repoHref?: string;
}

/** One project: its cover, then title and stage, summary, outbound links. */
export function ProjectCard({
	title,
	href,
	summary,
	stage,
	image,
	urlHref,
	repoHref,
	level = 2,
}: ProjectCardProps & { level?: 2 | 3 }) {
	const slug = projectSlugFromHref(href);
	return (
		<article data-cover-host data-lit data-project-card {...stylex.props(styles.card)}>
			<div {...stylex.props(styles.media)}>
				<Cover seed={slug ?? title} image={image} style={projectMediaStyle(slug)} />
			</div>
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
				{urlHref || repoHref ? (
					<div {...stylex.props(styles.links)}>
						{urlHref ? (
							<Link href={urlHref} color="primary" weight="medium" isExternalLink>
								Visit
							</Link>
						) : null}
						{repoHref ? (
							<Link href={repoHref} color="primary" weight="medium" isExternalLink>
								Source
							</Link>
						) : null}
					</div>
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
		<ul {...stylex.props(styles.grid)}>
			{projects.map((p) => (
				<li key={p.href}>
					<ProjectCard {...p} level={level} />
				</li>
			))}
		</ul>
	);
}
