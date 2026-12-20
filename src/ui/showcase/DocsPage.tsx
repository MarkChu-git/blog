import type { ReactNode } from "react";
import * as stylex from "@stylexjs/stylex";
import { Heading } from "@astryxdesign/core/Heading";
import { Text } from "@astryxdesign/core/Text";
import { Divider } from "@astryxdesign/core/Divider";
import { ClickableCard } from "@astryxdesign/core/ClickableCard";
import {
	colorVars,
	radiusVars,
	spacingVars,
} from "@astryxdesign/core/theme/tokens.stylex";
import { Container } from "../Container";
import { formatDate } from "../format";
import type { DocGroup, DocLink } from "./docs-types";
import type { EditAttrs } from "./media";

const styles = stylex.create({
	layout: {
		display: "grid",
		gridTemplateColumns: {
			default: "minmax(0, 1fr)",
			"@media (min-width: 900px)": "220px minmax(0, 680px)",
		},
		columnGap: spacingVars["--spacing-12"],
		rowGap: spacingVars["--spacing-8"],
		justifyContent: "center",
	},
	aside: {
		alignSelf: "start",
		position: { default: "static", "@media (min-width: 900px)": "sticky" },
		top: `calc(${spacingVars["--spacing-12"]} + ${spacingVars["--spacing-6"]})`,
		display: "flex",
		flexDirection: "column",
		gap: spacingVars["--spacing-6"],
	},
	home: {
		color: colorVars["--color-text-primary"],
		textDecoration: "none",
		fontWeight: 600,
		":hover": { color: colorVars["--color-text-accent"] },
	},
	navSection: { display: "flex", flexDirection: "column", gap: spacingVars["--spacing-2"] },
	navList: {
		listStyle: "none",
		margin: 0,
		padding: 0,
		display: "flex",
		flexDirection: "column",
		gap: spacingVars["--spacing-0-5"],
	},
	navLink: {
		display: "block",
		paddingBlock: spacingVars["--spacing-1"],
		paddingInline: spacingVars["--spacing-2"],
		marginInline: `calc(-1 * ${spacingVars["--spacing-2"]})`,
		borderRadius: radiusVars["--radius-element"],
		fontSize: "0.875rem",
		textDecoration: "none",
		color: {
			default: colorVars["--color-text-secondary"],
			":hover": colorVars["--color-text-primary"],
		},
		backgroundColor: { default: "transparent", ":hover": colorVars["--color-background-muted"] },
	},
	navLinkCurrent: {
		color: colorVars["--color-text-primary"],
		backgroundColor: colorVars["--color-background-muted"],
		fontWeight: 500,
	},
	main: { minWidth: 0 },
	header: {
		display: "flex",
		flexDirection: "column",
		gap: spacingVars["--spacing-3"],
		marginBlockEnd: spacingVars["--spacing-8"],
	},
	footer: {
		display: "flex",
		flexDirection: "column",
		gap: spacingVars["--spacing-6"],
		marginBlockStart: spacingVars["--spacing-12"],
	},
	pager: {
		display: "grid",
		gridTemplateColumns: "1fr 1fr",
		gap: spacingVars["--spacing-4"],
	},
	pagerNext: { gridColumnStart: 2, textAlign: "end" },
	pagerText: { display: "flex", flexDirection: "column", gap: spacingVars["--spacing-1"] },
});

export interface DocsPageProps {
	title: string;
	summary?: string | null;
	/** ISO timestamp of the last update. */
	updatedAt: string;
	currentHref: string;
	groups: DocGroup[];
	prev?: DocLink | null;
	next?: DocLink | null;
	edit?: { title?: EditAttrs; summary?: EditAttrs };
	/** The Portable Text body, rendered by Prose.astro in the shell. */
	children?: ReactNode;
}

/** /docs/[slug]: section sidebar, article, last-updated and prev/next. */
export function DocsPage({
	title,
	summary,
	updatedAt,
	currentHref,
	groups,
	prev,
	next,
	edit,
	children,
}: DocsPageProps) {
	return (
		<Container width="wide">
			<div {...stylex.props(styles.layout)}>
				<aside {...stylex.props(styles.aside)}>
					<a href="/docs" {...stylex.props(styles.home)}>
						<Text weight="semibold" color="inherit">
							Docs
						</Text>
					</a>
					{groups.map((group) => (
						<nav key={group.label} aria-label={group.label} {...stylex.props(styles.navSection)}>
							<Text size="xsm" weight="medium" color="secondary">
								{group.label}
							</Text>
							<ul {...stylex.props(styles.navList)}>
								{group.docs.map((d) => {
									const current = d.href === currentHref;
									return (
										<li key={d.href}>
											<a
												href={d.href}
												aria-current={current ? "page" : undefined}
												{...stylex.props(styles.navLink, current && styles.navLinkCurrent)}
											>
												{d.title}
											</a>
										</li>
									);
								})}
							</ul>
						</nav>
					))}
				</aside>

				<article {...stylex.props(styles.main)}>
					<header {...stylex.props(styles.header)}>
						<div {...edit?.title}>
							<Heading level={1} type="display-2">
								{title}
							</Heading>
						</div>
						{summary ? (
							<div {...edit?.summary}>
								<Text type="large" color="secondary" textWrap="pretty">
									{summary}
								</Text>
							</div>
						) : null}
					</header>

					{children}

					<footer {...stylex.props(styles.footer)}>
						<Text size="xsm" color="secondary">
							<time dateTime={updatedAt}>Last updated {formatDate(updatedAt)}</time>
						</Text>
						<Divider />
						<nav aria-label="More docs" {...stylex.props(styles.pager)}>
							{prev ? (
								<ClickableCard label={`Previous: ${prev.title}`} href={prev.href} padding={4}>
									<div {...stylex.props(styles.pagerText)}>
										<Text size="xsm" color="secondary">
											Previous
										</Text>
										<Text weight="medium">{prev.title}</Text>
									</div>
								</ClickableCard>
							) : null}
							{next ? (
								<div {...stylex.props(styles.pagerNext)}>
									<ClickableCard label={`Next: ${next.title}`} href={next.href} padding={4}>
										<div {...stylex.props(styles.pagerText)}>
											<Text size="xsm" color="secondary">
												Next
											</Text>
											<Text weight="medium">{next.title}</Text>
										</div>
									</ClickableCard>
								</div>
							) : null}
						</nav>
					</footer>
				</article>
			</div>
		</Container>
	);
}
