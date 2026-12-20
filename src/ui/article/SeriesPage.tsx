import * as stylex from "@stylexjs/stylex";
import { Heading } from "@astryxdesign/core/Heading";
import { Text } from "@astryxdesign/core/Text";
import {
	colorVars,
	radiusVars,
	spacingVars,
} from "@astryxdesign/core/theme/tokens.stylex";
import { Container } from "../Container";
import { formatDate } from "../format";

const styles = stylex.create({
	header: {
		display: "flex",
		flexDirection: "column",
		gap: spacingVars["--spacing-2"],
		marginBlockEnd: spacingVars["--spacing-10"],
	},
	list: {
		listStyle: "none",
		margin: 0,
		padding: 0,
		display: "flex",
		flexDirection: "column",
		gap: spacingVars["--spacing-1"],
	},
	row: {
		display: "grid",
		gridTemplateColumns: "3rem 1fr",
		columnGap: spacingVars["--spacing-4"],
		alignItems: "start",
		color: "inherit",
		textDecoration: "none",
		paddingBlock: spacingVars["--spacing-4"],
		paddingInline: spacingVars["--spacing-5"],
		marginInline: `calc(-1 * ${spacingVars["--spacing-5"]})`,
		borderRadius: radiusVars["--radius-container"],
		backgroundColor: {
			default: "transparent",
			":hover": colorVars["--color-background-muted"],
			":focus-visible": colorVars["--color-background-muted"],
		},
		transitionProperty: "background-color",
		transitionDuration: "120ms",
	},
	number: { textAlign: "end", paddingBlockStart: spacingVars["--spacing-0-5"] },
	body: { display: "flex", flexDirection: "column", gap: spacingVars["--spacing-1"], minWidth: 0 },
});

export interface SeriesPart {
	href: string;
	title: string;
	excerpt?: string | null;
	date?: Date | string | null;
	readingTime: number;
}

export interface SeriesPageProps {
	title: string;
	parts: SeriesPart[];
}

/** One series: its parts in reading order. */
export function SeriesPage({ title, parts }: SeriesPageProps) {
	return (
		<Container>
			<header {...stylex.props(styles.header)}>
				<Text size="xsm" weight="medium" color="accent">
					Series
				</Text>
				<Heading level={1} type="display-3">
					{title}
				</Heading>
				<Text type="large" weight="normal" color="secondary">
					{parts.length} {parts.length === 1 ? "part" : "parts"} — best read in order.
				</Text>
			</header>
			{parts.length === 0 ? (
				<Text color="secondary">No posts in this series yet.</Text>
			) : (
				<ol {...stylex.props(styles.list)}>
					{parts.map((p, i) => (
						<li key={p.href}>
							<a href={p.href} {...stylex.props(styles.row)}>
								<Text type="code" size="xl" color="disabled" xstyle={styles.number}>
									{i + 1}
								</Text>
								<div {...stylex.props(styles.body)}>
									<Text size="sm" color="disabled">
										{p.date ? `${formatDate(p.date)} · ` : ""}
										{p.readingTime} min read
									</Text>
									<Heading level={2} type="display-3" weight="semibold">
										{p.title}
									</Heading>
									{p.excerpt ? (
										<Text color="secondary" textWrap="pretty">
											{p.excerpt}
										</Text>
									) : null}
								</div>
							</a>
						</li>
					))}
				</ol>
			)}
		</Container>
	);
}
