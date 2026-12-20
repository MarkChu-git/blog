import { spacingVars } from "@astryxdesign/core/theme/tokens.stylex";
import { Token } from "@astryxdesign/core/Token";
import * as stylex from "@stylexjs/stylex";

const styles = stylex.create({
	row: { display: "flex", flexWrap: "wrap", gap: spacingVars["--spacing-2"] },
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
			{items.map((c) => (
				<Token key={`${c.href ?? ""}${c.label}`} label={c.label} href={c.href} size="sm" />
			))}
		</div>
	);
}
