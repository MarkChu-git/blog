import * as stylex from "@stylexjs/stylex";
import { Heading } from "@astryxdesign/core/Heading";
import { Text } from "@astryxdesign/core/Text";
import {
	colorVars,
	radiusVars,
	spacingVars,
} from "@astryxdesign/core/theme/tokens.stylex";
import { formatDate } from "./format";

const styles = stylex.create({
	list: {
		listStyle: "none",
		margin: 0,
		padding: 0,
		display: "flex",
		flexDirection: "column",
		gap: spacingVars["--spacing-1"],
	},
	link: {
		display: "block",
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
	text: { display: "flex", flexDirection: "column", gap: spacingVars["--spacing-1"] },
});

export interface Entry {
	href?: string;
	title?: string | null;
	summary?: string | null;
	date?: Date | string | null;
}

/** Plain-prose list of entries: title, summary, date. A row is one link. */
export function EntryList({ entries }: { entries: Entry[] }) {
	return (
		<ul {...stylex.props(styles.list)}>
			{entries.map((e, i) => {
				const body = (
					<div {...stylex.props(styles.text)}>
						{e.title ? (
							<Heading level={3} weight="semibold">
								{e.title}
							</Heading>
						) : null}
						{e.summary ? (
							<Text color="secondary" textWrap="pretty">
								{e.summary}
							</Text>
						) : null}
						{e.date ? (
							<Text size="sm" color="disabled">
								{formatDate(e.date)}
							</Text>
						) : null}
					</div>
				);
				return (
					<li key={e.href ?? i}>
						{e.href ? (
							<a href={e.href} {...stylex.props(styles.link)}>
								{body}
							</a>
						) : (
							body
						)}
					</li>
				);
			})}
		</ul>
	);
}
