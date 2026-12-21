import { colorVars, spacingVars } from "@astryxdesign/core/theme/tokens.stylex";
import * as stylex from "@stylexjs/stylex";

/** How many of the three blocks are filled. */
export type Level = 0 | 1 | 2 | 3;

const styles = stylex.create({
	mark: {
		display: "inline-flex",
		alignItems: "center",
		gap: spacingVars["--spacing-2"],
		fontSize: "0.8125rem",
		lineHeight: 1.5,
		color: colorVars["--color-text-secondary"],
		whiteSpace: "nowrap",
	},
	blocks: { display: "inline-flex", gap: "2px" },
	block: {
		width: "0.4375rem",
		height: "0.4375rem",
		borderRadius: "2px",
		backgroundColor: colorVars["--color-border-emphasized"],
	},
	on: { backgroundColor: colorVars["--color-text-secondary"] },
	accent: { backgroundColor: colorVars["--color-accent"] },
});

/** A stage as a word and three small blocks: how far along a note or a project is. */
export function StatusMark({
	label,
	level,
	accent = false,
}: {
	label: string;
	level: Level;
	accent?: boolean;
}) {
	return (
		<span {...stylex.props(styles.mark)}>
			<span aria-hidden="true" {...stylex.props(styles.blocks)}>
				{[1, 2, 3].map((n) => (
					<span
						key={n}
						{...stylex.props(
							styles.block,
							n <= level && styles.on,
							n <= level && accent && styles.accent,
						)}
					/>
				))}
			</span>
			{label}
		</span>
	);
}
