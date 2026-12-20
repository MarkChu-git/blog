import * as stylex from "@stylexjs/stylex";
import { Heading } from "@astryxdesign/core/Heading";
import { Link } from "@astryxdesign/core/Link";
import { Text } from "@astryxdesign/core/Text";
import {
	colorVars,
	spacingVars,
} from "@astryxdesign/core/theme/tokens.stylex";
import { Container, PageHeader } from "../Container";

const styles = stylex.create({
	year: {
		display: "flex",
		flexDirection: "column",
		gap: spacingVars["--spacing-4"],
		marginBlockEnd: spacingVars["--spacing-10"],
	},
	yearHead: {
		paddingBlockEnd: spacingVars["--spacing-2"],
		borderBottomWidth: "1px",
		borderBottomStyle: "solid",
		borderBottomColor: colorVars["--color-border"],
	},
	month: {
		display: "grid",
		gridTemplateColumns: { default: "8rem 1fr", "@media (max-width: 600px)": "1fr" },
		columnGap: spacingVars["--spacing-4"],
		rowGap: spacingVars["--spacing-2"],
	},
	list: {
		listStyle: "none",
		margin: 0,
		padding: 0,
		display: "flex",
		flexDirection: "column",
		gap: spacingVars["--spacing-1"],
	},
	item: {
		display: "flex",
		alignItems: "baseline",
		gap: spacingVars["--spacing-3"],
	},
	day: { minWidth: "2ch" },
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
export function ArchivePage({ total, years }: { total: number; years: ArchiveYear[] }) {
	return (
		<Container>
			<PageHeader
				title="Archive"
				description={`${total} ${total === 1 ? "post" : "posts"} total.`}
			/>
			{years.length === 0 ? (
				<Text color="secondary">No posts yet.</Text>
			) : (
				years.map((y) => (
					<section key={y.year} {...stylex.props(styles.year)}>
						<div {...stylex.props(styles.yearHead)}>
							<Heading level={2} type="display-3" weight="semibold">
								{y.year}
							</Heading>
						</div>
						{y.months.map((m) => (
							<div key={m.name} {...stylex.props(styles.month)}>
								<Text as="h3" size="sm" weight="medium" color="secondary" display="block">
									{m.name}
								</Text>
								<ul {...stylex.props(styles.list)}>
									{m.posts.map((p) => (
										<li key={p.href} {...stylex.props(styles.item)}>
											<Text
												size="xsm"
												color="disabled"
												hasTabularNumbers
												xstyle={styles.day}
											>
												{String(p.day).padStart(2, "0")}
											</Text>
											<Link href={p.href} color="primary">
												{p.title}
											</Link>
										</li>
									))}
								</ul>
							</div>
						))}
					</section>
				))
			)}
		</Container>
	);
}
