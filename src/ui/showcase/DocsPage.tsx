import { ClickableCard } from "@astryxdesign/core/ClickableCard";
import { Divider } from "@astryxdesign/core/Divider";
import { Heading } from "@astryxdesign/core/Heading";
import { Text } from "@astryxdesign/core/Text";
import { colorVars, radiusVars, spacingVars } from "@astryxdesign/core/theme/tokens.stylex";
import * as stylex from "@stylexjs/stylex";
import type { ReactNode } from "react";

import { DEFAULT_LOCALE, localePath, type Locale } from "../../i18n/locale";
import { pageStrings } from "../../i18n/page";
import { Container } from "../Container";
import { formatDate } from "../format";
import { hangTitle } from "../optical";
import type { DocGroup, DocLink } from "./docs-types";
import type { EditAttrs } from "./media";

const styles = stylex.create({
	title: {
		fontSize: "calc(var(--title-scale) * clamp(1.875rem, 1.6rem + 1.1vw, 2.5rem))",
		lineHeight: "var(--title-leading, 1.12)",
		letterSpacing: "calc(var(--tracking) * -0.034em)",
	},
	layout: {
		display: "grid",
		gridTemplateColumns: {
			default: "minmax(0, 1fr)",
			"@media (min-width: 900px)": "196px minmax(0, 680px)",
			"@media (min-width: 1100px)": "minmax(0, 1fr) minmax(0, 680px) minmax(0, 1fr)",
		},
		columnGap: spacingVars["--spacing-10"],
		rowGap: spacingVars["--spacing-8"],
		justifyContent: "center",
	},
	aside: {
		alignSelf: "start",
		position: { default: "static", "@media (min-width: 900px)": "sticky" },
		top: spacingVars["--spacing-8"],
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
		fontSize: "0.9375rem",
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
		fontWeight: 510,
	},
	main: { minWidth: 0 },
	header: {
		display: "flex",
		flexDirection: "column",
		gap: spacingVars["--spacing-3"],
		marginBlockEnd: spacingVars["--spacing-10"],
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
	pagerText: {
		display: "flex",
		flexDirection: "column",
		gap: spacingVars["--spacing-1"],
		// The lines are taller than their letters: without this there is more air above and below
		// the words than beside them.
		marginBlock: `calc(-1 * ${spacingVars["--spacing-1"]})`,
	},
});

export interface DocsPageProps {
	locale?: Locale;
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
	locale = DEFAULT_LOCALE,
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
	const t = pageStrings[locale].docs;
	return (
		<Container>
			<div {...stylex.props(styles.layout)}>
				<aside {...stylex.props(styles.aside)}>
					<a href={localePath(locale, "/docs")} {...stylex.props(styles.home)}>
						<Text weight="semibold" color="inherit">
							{t.title}
						</Text>
					</a>
					{groups.map((group) => (
						<nav key={group.label} aria-label={group.label} {...stylex.props(styles.navSection)}>
							<Text size="sm" color="disabled">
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
							<Heading
								level={1}
								type="display-3"
								textWrap="balance"
								xstyle={styles.title}
								style={hangTitle(title)}
							>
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
						<Text size="sm" color="disabled">
							<time dateTime={updatedAt}>{t.updated(formatDate(updatedAt, locale))}</time>
						</Text>
						<Divider />
						<nav aria-label={t.more} {...stylex.props(styles.pager)}>
							{prev ? (
								<ClickableCard label={`${t.previous}: ${prev.title}`} href={prev.href} padding={4}>
									<div {...stylex.props(styles.pagerText)}>
										<Text size="sm" color="disabled">
											{t.previous}
										</Text>
										<Text weight="medium">{prev.title}</Text>
									</div>
								</ClickableCard>
							) : null}
							{next ? (
								<div {...stylex.props(styles.pagerNext)}>
									<ClickableCard label={`${t.next}: ${next.title}`} href={next.href} padding={4}>
										<div {...stylex.props(styles.pagerText)}>
											<Text size="sm" color="disabled">
												{t.next}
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
