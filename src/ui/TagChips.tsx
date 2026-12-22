import { colorVars, spacingVars } from "@astryxdesign/core/theme/tokens.stylex";
import * as stylex from "@stylexjs/stylex";

const styles = stylex.create({
	row: { display: "flex", flexWrap: "wrap", gap: spacingVars["--spacing-1-5"] },
	chip: {
		display: "inline-flex",
		alignItems: "center",
		minHeight: "1.5rem",
		boxSizing: "border-box",
		paddingInline: spacingVars["--spacing-2"],
		borderRadius: "6px",
		borderWidth: "1px",
		borderStyle: "solid",
		borderColor: {
			default: colorVars["--color-border"],
			":hover": colorVars["--color-border-emphasized"],
		},
		backgroundColor: {
			default: colorVars["--color-background-card"],
			":hover": colorVars["--color-neutral"],
		},
		fontSize: "0.75rem",
		lineHeight: 1.4,
		textDecoration: "none",
		whiteSpace: "nowrap",
		color: {
			default: colorVars["--color-text-secondary"],
			":hover": colorVars["--color-text-primary"],
		},
		transitionProperty: "color, background-color, border-color",
		transitionDuration: "120ms",
	},
});

export interface Chip {
	label: string;
	href?: string;
}

/** A wrapped row of small linked labels (categories, tags). */
export function TagChips({ items }: { items: Chip[] }) {
	if (items.length === 0) {
		return null;
	}
	return (
		<div {...stylex.props(styles.row)}>
			{items.map((c) =>
				c.href ? (
					<a key={c.href} href={c.href} {...stylex.props(styles.chip)}>
						{c.label}
					</a>
				) : (
					<span key={c.label} {...stylex.props(styles.chip)}>
						{c.label}
					</span>
				),
			)}
		</div>
	);
}
