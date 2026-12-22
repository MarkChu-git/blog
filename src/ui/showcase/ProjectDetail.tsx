import { Breadcrumbs, BreadcrumbItem } from "@astryxdesign/core/Breadcrumbs";
import { Button } from "@astryxdesign/core/Button";
import { Heading } from "@astryxdesign/core/Heading";
import { Text } from "@astryxdesign/core/Text";
import { radiusVars, spacingVars } from "@astryxdesign/core/theme/tokens.stylex";
import * as stylex from "@stylexjs/stylex";
import type { ReactNode } from "react";

import { DEFAULT_LOCALE, localePath, type Locale } from "../../i18n/locale";
import { pageStrings, type PageStrings } from "../../i18n/page";
import { Container, Split } from "../Container";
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
	gap: { height: { default: spacingVars["--spacing-10"], [WIDE]: "4.5rem" } },
	heroImg: { display: "block", width: "100%", height: "auto" },
});

export interface ProjectDetailProps {
	locale?: Locale;
	title: string;
	summary?: string | null;
	stage?: string | null;
	image?: ShowcaseImage;
	/** Project slug: pairs this page's title and picture with the card they came from. */
	slug?: string;
	urlHref?: string;
	repoHref?: string;
	edit?: { title?: EditAttrs; summary?: EditAttrs; featured_image?: EditAttrs };
	/** The Portable Text body, rendered by Prose.astro in the shell. */
	children?: ReactNode;
}

type Links = Pick<ProjectDetailProps, "urlHref" | "repoHref"> & { t: PageStrings["projects"] };

function Actions({ urlHref, repoHref, t }: Links) {
	if (!urlHref && !repoHref) {
		return null;
	}
	const external = { target: "_blank", rel: "noopener noreferrer" };
	return (
		<div {...stylex.props(styles.actions)}>
			{urlHref ? <Button label={t.visit} variant="primary" href={urlHref} {...external} /> : null}
			{repoHref ? (
				<Button label={t.source} variant="secondary" href={repoHref} {...external} />
			) : null}
		</div>
	);
}

/** /projects/[slug]: title, stage, links, picture, and the rendered body as children. */
export function ProjectDetail({
	locale = DEFAULT_LOCALE,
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
	const t = pageStrings[locale];
	return (
		<Container>
			<article>
				<header {...stylex.props(styles.header)}>
					<Breadcrumbs variant="supporting" label={t.breadcrumbs}>
						<BreadcrumbItem href={localePath(locale, "/projects")}>
							{t.projects.title}
						</BreadcrumbItem>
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
					<StageBadge stage={stage} locale={locale} />
					<Actions t={t.projects} urlHref={urlHref} repoHref={repoHref} />
				</header>

				{image ? (
					<div
						style={projectMediaStyle(slug ?? null)}
						{...stylex.props(styles.hero)}
						{...edit?.featured_image}
					>
						<img
							src={image.src}
							srcSet={image.srcSet}
							sizes={image.srcSet ? "(min-width: 1250px) 1200px, 96vw" : undefined}
							fetchPriority="high"
							alt={image.alt}
							width={image.width}
							height={image.height}
							decoding="async"
							{...stylex.props(styles.heroImg)}
						/>
					</div>
				) : (
					<div {...stylex.props(styles.gap)} />
				)}

				<Split>{children}</Split>
			</article>
		</Container>
	);
}
