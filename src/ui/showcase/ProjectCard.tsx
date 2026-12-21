import * as stylex from "@stylexjs/stylex";
import { ClickableCard } from "@astryxdesign/core/ClickableCard";
import { Heading } from "@astryxdesign/core/Heading";
import { Text } from "@astryxdesign/core/Text";
import { Link } from "@astryxdesign/core/Link";
import {
	colorVars,
	radiusVars,
	spacingVars,
} from "@astryxdesign/core/theme/tokens.stylex";
import type { ShowcaseImage } from "./media";
import { StageBadge } from "./StageBadge";

const styles = stylex.create({
	card: { height: "100%" },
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
	return (
		<ClickableCard label={title} href={href} padding={0} xstyle={styles.card}>
			<div {...stylex.props(styles.inner)}>
				<div {...stylex.props(styles.media)}>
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
							{...stylex.props(styles.img)}
						/>
					) : (
						<span {...stylex.props(styles.monogram)} aria-hidden="true">
							{title.trim().charAt(0).toUpperCase()}
						</span>
					)}
				</div>
				<div {...stylex.props(styles.body)}>
					<Heading level={2} type="display-3" weight="semibold">
						{title}
					</Heading>
					{summary ? (
						<Text color="secondary" textWrap="pretty">
							{summary}
						</Text>
					) : null}
					{urlHref || repoHref ? (
						<div {...stylex.props(styles.links)}>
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
		</ClickableCard>
	);
}
