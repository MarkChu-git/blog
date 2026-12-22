import { colorVars } from "@astryxdesign/core/theme/tokens.stylex";
import * as stylex from "@stylexjs/stylex";

import type { Locale } from "../i18n/locale";
import { formatDateShort } from "./format";

const styles = stylex.create({
	date: {
		fontSize: "0.875rem",
		lineHeight: 1.5,
		fontVariantNumeric: "tabular-nums",
		color: colorVars["--color-text-disabled"],
		whiteSpace: "nowrap",
	},
});

/** A date as quiet meta text: Dec 20, 2026. */
export function DateLabel({
	date,
	locale,
}: {
	date: Date | string | null | undefined;
	locale?: Locale;
}) {
	const text = formatDateShort(date, locale);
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
