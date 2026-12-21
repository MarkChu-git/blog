import { Breadcrumbs, BreadcrumbItem } from "@astryxdesign/core/Breadcrumbs";
import { Button } from "@astryxdesign/core/Button";
import { Divider } from "@astryxdesign/core/Divider";
import { Heading } from "@astryxdesign/core/Heading";
import { Text } from "@astryxdesign/core/Text";
import { colorVars, radiusVars, spacingVars } from "@astryxdesign/core/theme/tokens.stylex";
import * as stylex from "@stylexjs/stylex";
import type { ReactNode } from "react";

import { Container } from "../Container";
import { projectMediaStyle, projectTitleStyle } from "../motion";
import type { EditAttrs, ShowcaseImage } from "./media";
import { StageBadge } from "./StageBadge";

const styles = stylex.create({
	header: {
		maxWidth: "680px",
		marginInline: "auto",
		display: "flex",
		flexDirection: "column",
		gap: spacingVars["--spacing-4"],
		marginBlockEnd: spacingVars["--spacing-8"],
	},
	titleRow: {
		display: "flex",
		flexWrap: "wrap",
		alignItems: "center",
		gap: spacingVars["--spacing-4"],
	},
	actions: { display: "flex", flexWrap: "wrap", gap: spacingVars["--spacing-3"] },
	hero: {
		overflow: "hidden",
		borderRadius: radiusVars["--radius-container"],
		borderWidth: "1px",
		borderStyle: "solid",
		borderColor: colorVars["--color-border"],
		backgroundColor: colorVars["--color-background-muted"],
		marginBlockEnd: spacingVars["--spacing-10"],
	},
	heroImg: { display: "block", width: "100%", height: "auto" },
	body: {
		maxWidth: "680px",
		marginInline: "auto",
		paddingBlockStart: spacingVars["--spacing-4"],
	},
	meta: {
		maxWidth: "680px",
		marginInline: "auto",
		display: "flex",
		flexWrap: "wrap",
		columnGap: spacingVars["--spacing-10"],
		rowGap: spacingVars["--spacing-4"],
		marginBlockEnd: spacingVars["--spacing-8"],
	},
	rule: { maxWidth: "680px", marginInline: "auto" },
	metaItem: { display: "flex", flexDirection: "column", gap: spacingVars["--spacing-1"] },
});

export interface ProjectDetailProps {
	title: string;
	summary?: string | null;
	stage?: string | null;
	image?: ShowcaseImage;
	/** Project slug: pairs this page's title and hero with the card they came from. */
	slug?: string;
	urlHref?: string;
	repoHref?: string;
	edit?: { title?: EditAttrs; summary?: EditAttrs; featured_image?: EditAttrs };
	/** The Portable Text body, rendered by Prose.astro in the shell. */
	children?: ReactNode;
}

const host = (href: string) => href.replace(/^https?:\/\//u, "").replace(/\/$/u, "");

/** /projects/[slug]: hero, metadata, and the rendered body as children. */
export function ProjectDetail({
	title,
	summary,
	stage,
	image,
	slug,
	urlHref,
	repoHref,
	edit,
	children,
}: ProjectDetailProps) {
	return (
		<Container width="wide">
			<article>
				<header {...stylex.props(styles.header)}>
					<Breadcrumbs variant="supporting">
						<BreadcrumbItem href="/projects">Projects</BreadcrumbItem>
						<BreadcrumbItem isCurrent>{title}</BreadcrumbItem>
					</Breadcrumbs>
					<div {...stylex.props(styles.titleRow)}>
						<div {...edit?.title}>
							<div style={projectTitleStyle(slug ?? null)}>
								<Heading level={1} type="display-2">
									{title}
								</Heading>
							</div>
						</div>
					</div>
					{summary ? (
						<div {...edit?.summary}>
							<Text type="large" color="secondary" textWrap="pretty">
								{summary}
							</Text>
						</div>
					) : null}
					{urlHref || repoHref ? (
						<div {...stylex.props(styles.actions)}>
							{urlHref ? (
								<Button
									label="Visit site"
									variant="primary"
									href={urlHref}
									target="_blank"
									rel="noopener noreferrer"
								/>
							) : null}
							{repoHref ? (
								<Button
									label="Source code"
									variant="secondary"
									href={repoHref}
									target="_blank"
									rel="noopener noreferrer"
								/>
							) : null}
						</div>
					) : null}
				</header>

				{image ? (
					<div
						style={projectMediaStyle(slug ?? null)}
						{...stylex.props(styles.hero)}
						{...edit?.featured_image}
					>
						<img
							src={image.src}
							alt={image.alt}
							width={image.width}
							height={image.height}
							decoding="async"
							{...stylex.props(styles.heroImg)}
						/>
					</div>
				) : null}

				{urlHref || repoHref || stage ? (
					<>
						<div {...stylex.props(styles.meta)}>
							{stage ? (
								<div {...stylex.props(styles.metaItem)}>
									<Text size="xsm" color="secondary" weight="medium">
										Stage
									</Text>
									<StageBadge stage={stage} />
								</div>
							) : null}
							{urlHref ? (
								<div {...stylex.props(styles.metaItem)}>
									<Text size="xsm" color="secondary" weight="medium">
										Live site
									</Text>
									<Text size="sm">{host(urlHref)}</Text>
								</div>
							) : null}
							{repoHref ? (
								<div {...stylex.props(styles.metaItem)}>
									<Text size="xsm" color="secondary" weight="medium">
										Repository
									</Text>
									<Text size="sm">{host(repoHref)}</Text>
								</div>
							) : null}
						</div>
						<div {...stylex.props(styles.rule)}>
							<Divider />
						</div>
					</>
				) : null}

				<div {...stylex.props(styles.body)}>{children}</div>
			</article>
		</Container>
	);
}
