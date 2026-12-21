import { Heading } from "@astryxdesign/core/Heading";
import { Link } from "@astryxdesign/core/Link";
import { Text } from "@astryxdesign/core/Text";
import { colorVars, radiusVars, spacingVars } from "@astryxdesign/core/theme/tokens.stylex";
import * as stylex from "@stylexjs/stylex";
import type * as React from "react";

import { projectMediaStyle, projectSlugFromHref, projectTitleStyle } from "../motion";
import SpotlightCard from "../vendor/reactbits/SpotlightCard";
import type { ShowcaseImage } from "./media";
import { StageBadge } from "./StageBadge";
import { Tilt } from "./Tilt";

const styles = stylex.create({
	card: { height: "100%" },
	// The title link stretches over the whole card so the card is one target.
	titleLink: {
		color: "inherit",
		textDecoration: "none",
		outline: "none",
		"::after": { content: '""', position: "absolute", inset: 0, zIndex: 1 },
	},
	raised: { position: "relative", zIndex: 2 },
	media: {
		position: "relative",
		aspectRatio: "16 / 9",
		overflow: "hidden",
		backgroundColor: colorVars["--color-background-muted"],
		borderBottomWidth: "1px",
		borderBottomStyle: "solid",
		borderBottomColor: colorVars["--color-border"],
		display: "flex",
		alignItems: "center",
		justifyContent: "center",
	},
	img: { width: "100%", height: "100%", objectFit: "cover", display: "block" },
	monogram: {
		fontSize: "3rem",
		fontWeight: 600,
		letterSpacing: "-0.04em",
		color: colorVars["--color-text-secondary"],
		userSelect: "none",
	},
	body: {
		display: "flex",
		flexDirection: "column",
		gap: spacingVars["--spacing-3"],
		padding: spacingVars["--spacing-5"],
		flexGrow: 1,
	},
	badge: {
		position: "absolute",
		insetBlockStart: spacingVars["--spacing-3"],
		insetInlineStart: spacingVars["--spacing-3"],
		zIndex: 1,
	},
	links: {
		display: "flex",
		gap: spacingVars["--spacing-4"],
		marginBlockStart: "auto",
		paddingBlockStart: spacingVars["--spacing-2"],
	},
	inner: {
		display: "flex",
		flexDirection: "column",
		height: "100%",
		borderRadius: radiusVars["--radius-container"],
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

/** One portfolio tile: image on top, title + stage, summary, outbound links. */
export function ProjectCard({
	title,
	href,
	summary,
	stage,
	image,
	urlHref,
	repoHref,
}: ProjectCardProps) {
	const slug = projectSlugFromHref(href);
	return (
		<Tilt>
			<SpotlightCard
				{...stylex.props(styles.card)}
				spotlightColor="var(--color-accent)"
				intensity={0.2}
				spotlightSize={280}
				softness={0.85}
				borderGlow={0.9}
				style={
					{
						...stylex.props(styles.card).style,
						padding: 0,
						borderRadius: "var(--radius-element)",
						// Use the theme's tokens instead of the component's built-in palette.
						"--spotlight-card-surface": "var(--color-background-card)",
						"--spotlight-card-border": "var(--color-border)",
						"--spotlight-card-shadow": "none",
					} as React.CSSProperties
				}
			>
				<div {...stylex.props(styles.inner)}>
					<div style={projectMediaStyle(slug)} {...stylex.props(styles.media)}>
						<div {...stylex.props(styles.badge)}>
							<StageBadge stage={stage} />
						</div>
						{image ? (
							<img
								src={image.src}
								alt=""
								aria-hidden="true"
								width={image.width}
								height={image.height}
								loading="lazy"
								decoding="async"
								className="tilt-parallax"
								{...stylex.props(styles.img)}
							/>
						) : (
							<span {...stylex.props(styles.monogram)} aria-hidden="true">
								{title.trim().charAt(0).toUpperCase()}
							</span>
						)}
					</div>
					<div {...stylex.props(styles.body)}>
						<div style={projectTitleStyle(slug)}>
							<Heading level={2} type="display-3" weight="semibold">
								<a href={href} {...stylex.props(styles.titleLink)}>
									{title}
								</a>
							</Heading>
						</div>
						{summary ? (
							<Text color="secondary" textWrap="pretty">
								{summary}
							</Text>
						) : null}
						{urlHref || repoHref ? (
							<div {...stylex.props(styles.links, styles.raised)}>
								{urlHref ? (
									<Link href={urlHref} isExternalLink size="sm">
										Visit
									</Link>
								) : null}
								{repoHref ? (
									<Link href={repoHref} isExternalLink size="sm">
										Source
									</Link>
								) : null}
							</div>
						) : null}
					</div>
				</div>
			</SpotlightCard>
		</Tilt>
	);
}
