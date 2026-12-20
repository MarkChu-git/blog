import * as stylex from "@stylexjs/stylex";
import { Heading } from "@astryxdesign/core/Heading";
import { Text } from "@astryxdesign/core/Text";
import { spacingVars } from "@astryxdesign/core/theme/tokens.stylex";
import { formatDate } from "../format";

const styles = stylex.create({
	list: {
		listStyle: "none",
		margin: 0,
		padding: 0,
		display: "flex",
		flexDirection: "column",
		gap: spacingVars["--spacing-6"],
	},
	item: {
		display: "flex",
		flexDirection: "column",
		gap: spacingVars["--spacing-1"],
	},
});

export interface Note {
	id: string;
	title?: string | null;
	text: string;
	date?: Date | null;
}

/** Short notes as plain prose: optional title, first paragraph, date. Not linked. */
export function NoteList({ notes }: { notes: Note[] }) {
	return (
		<ul {...stylex.props(styles.list)}>
			{notes.map((n) => (
				<li key={n.id} {...stylex.props(styles.item)}>
					{n.title ? (
						<Heading level={3} weight="semibold">
							{n.title}
						</Heading>
					) : null}
					{n.text ? (
						<Text color={n.title ? "secondary" : "primary"} textWrap="pretty">
							{n.text}
						</Text>
					) : null}
					{n.date ? (
						<Text size="sm" color="disabled">
							{formatDate(n.date)}
						</Text>
					) : null}
				</li>
			))}
		</ul>
	);
}
