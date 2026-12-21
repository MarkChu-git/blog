import { Breadcrumbs, BreadcrumbItem } from "@astryxdesign/core/Breadcrumbs";
import { Button } from "@astryxdesign/core/Button";
import { Heading } from "@astryxdesign/core/Heading";
import { Text } from "@astryxdesign/core/Text";
import { colorVars, radiusVars, spacingVars } from "@astryxdesign/core/theme/tokens.stylex";
import * as stylex from "@stylexjs/stylex";
import type { ReactNode } from "react";

import { Container, Split } from "../Container";
import { Cover } from "../Cover";
import { projectMediaStyle, projectTitleStyle } from "../motion";
import type { EditAttrs, ShowcaseImage } from "./media";
import { StageBadge } from "./StageBadge";

const WIDE = "@media (min-width: 1100px)";

const styles = stylex.create({
	header: {
		display: "flex",
		flexDirection: "column",
		alignItems: "flex-start",
		gap: spacingVars["--spacing-5"],
	},
	title: { marginInlineStart: "-0.04em" },
	summary: { maxWidth: "42rem" },
	actions: { display: "flex", flexWrap: "wrap", gap: spacingVars["--spacing-3"] },
	hero: {
		position: "relative",
		overflow: "hidden",
		borderRadius: radiusVars["--radius-container"],
		marginBlockStart: { default: spacingVars["--spacing-8"], [WIDE]: "3.5rem" },
		marginBlockEnd: { default: spacingVars["--spacing-10"], [WIDE]: "4.5rem" },
	},
	heroImg: { display: "block", width: "100%", height: "auto" },
	drawn: { aspectRatio: { default: "3 / 2", "@media (min-width: 800px)": "2 / 1" } },
	meta: {
		display: { default: "flex", ":empty": "none" },
		flexDirection: { default: "row", [WIDE]: "column" },
		flexWrap: "wrap",
		columnGap: spacingVars["--spacing-10"],
		rowGap: spacingVars["--spacing-5"],
		marginBlockEnd: { default: spacingVars["--spacing-6"], [WIDE]: 0 },
	},
	label: { fontSize: "0.8125rem", lineHeight: 1.5, color: colorVars["--color-text-disabled"] },
	host: { overflowWrap: "anywhere" },
	metaItem: { display: "flex", flexDirection: "column", gap: spacingVars["--spacing-0-5"] },
});

export interface ProjectDetailProps {
	title: string;
	summary?: string | null;
	stage?: string | null;
	image?: ShowcaseImage;
	/** Project slug: pairs this page's title and cover with the card they came from. */
	slug?: string;
	urlHref?: string;
	repoHref?: string;
	edit?: { title?: EditAttrs; summary?: EditAttrs; featured_image?: EditAttrs };
	/** The Portable Text body, rendered by Prose.astro in the shell. */
	children?: ReactNode;
}

const host = (href: string) => href.replace(/^https?:\/\//u, "").replace(/\/$/u, "");

function MetaItem({ label, children }: { label: string; children: ReactNode }) {
	return (
		<div {...stylex.props(styles.metaItem)}>
			<span {...stylex.props(styles.label)}>{label}</span>
			{children}
		</div>
	);
}

type Links = Pick<ProjectDetailProps, "urlHref" | "repoHref">;

function Actions({ urlHref, repoHref }: Links) {
	if (!urlHref && !repoHref) {
		return null;
	}
	const external = { target: "_blank", rel: "noopener noreferrer" };
	return (
		<div {...stylex.props(styles.actions)}>
			{urlHref ? (
				<Button label="Visit site" variant="primary" href={urlHref} {...external} />
			) : null}
			{repoHref ? (
				<Button label="Source code" variant="secondary" href={repoHref} {...external} />
			) : null}
		</div>
	);
}

function Facts({ stage, urlHref, repoHref }: Links & Pick<ProjectDetailProps, "stage">) {
	return (
		<div {...stylex.props(styles.meta)}>
			{stage ? (
				<MetaItem label="Stage">
					<StageBadge stage={stage} />
				</MetaItem>
			) : null}
			{urlHref ? (
				<MetaItem label="Live site">
					<Text xstyle={styles.host}>{host(urlHref)}</Text>
				</MetaItem>
			) : null}
			{repoHref ? (
				<MetaItem label="Repository">
					<Text xstyle={styles.host}>{host(repoHref)}</Text>
				</MetaItem>
			) : null}
		</div>
	);
}

/** /projects/[slug]: title, cover, metadata, and the rendered body as children. */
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
		<Container>
			<article>
				<header {...stylex.props(styles.header)}>
					<Breadcrumbs variant="supporting">
						<BreadcrumbItem href="/projects">Projects</BreadcrumbItem>
						<BreadcrumbItem isCurrent>{title}</BreadcrumbItem>
					</Breadcrumbs>
					<div {...stylex.props(styles.title)} {...edit?.title}>
						<div style={projectTitleStyle(slug ?? null)}>
							<Heading level={1} type="display-2" textWrap="balance">
								{title}
							</Heading>
						</div>
					</div>
					{summary ? (
						<div {...stylex.props(styles.summary)} {...edit?.summary}>
							<Text type="large" color="secondary" textWrap="pretty">
								{summary}
							</Text>
						</div>
					) : null}
					<Actions urlHref={urlHref} repoHref={repoHref} />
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
				) : (
					<div {...stylex.props(styles.hero, styles.drawn)} {...edit?.featured_image}>
						<Cover seed={slug ?? title} arrive style={projectMediaStyle(slug ?? null)} />
					</div>
				)}

				<Split margin={<Facts stage={stage} urlHref={urlHref} repoHref={repoHref} />}>
					{children}
				</Split>
			</article>
		</Container>
	);
}
