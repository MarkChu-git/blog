import { Heading } from "@astryxdesign/core/Heading";
import { Text } from "@astryxdesign/core/Text";
import { colorVars, radiusVars, spacingVars } from "@astryxdesign/core/theme/tokens.stylex";
import * as stylex from "@stylexjs/stylex";

import { formatDate } from "./format";
import { running } from "./running";

const styles = stylex.create({
	list: {
		listStyle: "none",
		margin: 0,
		padding: 0,
		display: "grid",
		gridTemplateColumns: "repeat(auto-fill, minmax(min(100%, 20rem), 1fr))",
		gap: spacingVars["--spacing-3"],
	},
	link: {
		display: "block",
		boxSizing: "border-box",
		height: "100%",
		color: "inherit",
		textDecoration: "none",
		padding: spacingVars["--spacing-5"],
		// Lines are taller than their letters, so this looks the same as the sides.
		paddingBlock: spacingVars["--spacing-4"],
		borderWidth: "1px",
		borderStyle: "solid",
		borderColor: colorVars["--color-border"],
		borderRadius: radiusVars["--radius-container"],
		backgroundColor: {
			default: colorVars["--color-background-card"],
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

/** Entries as plain cards: title, summary, date. A card is one link. */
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
							<Text color="secondary" style={running}>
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
