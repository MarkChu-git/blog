import { Heading } from "@astryxdesign/core/Heading";
import { Text } from "@astryxdesign/core/Text";
import { colorVars, spacingVars } from "@astryxdesign/core/theme/tokens.stylex";
import * as stylex from "@stylexjs/stylex";

import { DEFAULT_LOCALE, type Locale } from "../../i18n/locale";
import { pageStrings } from "../../i18n/page";
import { Container, PageHeader, Split } from "../Container";

const styles = stylex.create({
	year: {
		borderTopWidth: "1px",
		borderTopStyle: "solid",
		borderTopColor: colorVars["--color-border"],
		paddingBlockStart: spacingVars["--spacing-4"],
		marginBlockEnd: spacingVars["--spacing-12"],
	},
	// The year stays in the margin while its months scroll past.
	yearHead: {
		position: { default: "static", "@media (min-width: 1100px)": "sticky" },
		top: "5.5rem",
	},
	months: { display: "flex", flexDirection: "column", gap: spacingVars["--spacing-6"] },
	monthName: {
		margin: 0,
		paddingBlockStart: "0.45rem",
		fontSize: "0.9375rem",
		fontWeight: 400,
		lineHeight: 1.5,
		color: colorVars["--color-text-secondary"],
	},
	month: {
		display: "grid",
		gridTemplateColumns: {
			default: "7rem minmax(0, 1fr)",
			"@media (max-width: 600px)": "minmax(0, 1fr)",
		},
		columnGap: spacingVars["--spacing-4"],
		rowGap: spacingVars["--spacing-2"],
	},
	list: {
		listStyle: "none",
		margin: 0,
		padding: 0,
		display: "flex",
		flexDirection: "column",
	},
	item: {
		display: "flex",
		alignItems: "baseline",
		gap: spacingVars["--spacing-4"],
		paddingBlock: "0.35rem",
	},
	day: {
		minWidth: "2ch",
		fontSize: "0.9375rem",
		fontVariantNumeric: "tabular-nums",
		color: colorVars["--color-text-disabled"],
	},
	link: {
		color: "inherit",
		textDecoration: "none",
		fontSize: "1rem",
		fontWeight: 510,
		lineHeight: 1.4,
		letterSpacing: "calc(var(--tracking) * -0.012em)",
		"::after": { content: '""', position: "absolute", inset: 0 },
	},
});

export interface ArchivePost {
	href: string;
	title: string;
	/** Day of month, 1-31. */
	day: number;
}
export interface ArchiveMonth {
	name: string;
	posts: ArchivePost[];
}
export interface ArchiveYear {
	year: number;
	months: ArchiveMonth[];
}

/** Every post grouped by year and month. */
export function ArchivePage({
	total,
	years,
	locale = DEFAULT_LOCALE,
}: {
	total: number;
	years: ArchiveYear[];
	locale?: Locale;
}) {
	const t = pageStrings[locale].archive;
	return (
		<Container>
			<PageHeader title={t.title} description={t.total(total)} />
			{years.length === 0 ? (
				<Text color="secondary">{t.empty}</Text>
			) : (
				years.map((y) => (
					<section key={y.year} {...stylex.props(styles.year)}>
						<Split
							margin={
								<div {...stylex.props(styles.yearHead)}>
									<Heading level={2} type="display-3">
										{y.year}
									</Heading>
								</div>
							}
						>
							<div {...stylex.props(styles.months)}>
								{y.months.map((m) => (
									<div key={m.name} {...stylex.props(styles.month)}>
										<h3 {...stylex.props(styles.monthName)}>{m.name}</h3>
										<div data-glide>
											<ul {...stylex.props(styles.list)}>
												{m.posts.map((p) => (
													<li key={p.href} data-glide-item {...stylex.props(styles.item)}>
														<span {...stylex.props(styles.day)}>
															{String(p.day).padStart(2, "0")}
														</span>
														<a href={p.href} {...stylex.props(styles.link)}>
															{p.title}
														</a>
													</li>
												))}
											</ul>
										</div>
									</div>
								))}
							</div>
						</Split>
					</section>
				))
			)}
		</Container>
	);
}
