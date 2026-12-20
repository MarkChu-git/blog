import { colorVars } from "@astryxdesign/core/theme/tokens.stylex";
import * as stylex from "@stylexjs/stylex";

import { formatDateShort } from "./format";

const styles = stylex.create({
	date: {
		fontFamily: "var(--font-mono, ui-monospace, SFMono-Regular, Menlo, monospace)",
		fontSize: "0.75rem",
		lineHeight: 1.6,
		letterSpacing: "0.01em",
		fontVariantNumeric: "tabular-nums",
		color: colorVars["--color-text-disabled"],
		whiteSpace: "nowrap",
	},
});

/** A date as quiet monospace meta text: 2026-12-20. */
export function MonoDate({ date }: { date: Date | string | null | undefined }) {
	const text = formatDateShort(date);
	if (!text) {
		return null;
	}
	const d = typeof date === "string" ? new Date(date) : (date ?? new Date(0));
	return (
		<time dateTime={d.toISOString()} {...stylex.props(styles.date)}>
			{text}
		</time>
	);
}
