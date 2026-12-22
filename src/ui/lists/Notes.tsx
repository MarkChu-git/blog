import { colorVars, spacingVars } from "@astryxdesign/core/theme/tokens.stylex";
import * as stylex from "@stylexjs/stylex";
import type { ReactNode } from "react";

import { DEFAULT_LOCALE, type Locale } from "../../i18n/locale";
import type { ThoughtLook } from "../../utils/thought";
import { Split } from "../Container";
import { formatDate } from "../format";

const WIDE = "@media (min-width: 1100px)";

const styles = stylex.create({
	// One at a time: between two there is room for the first to go out of focus.
	list: {
		display: "flex",
		flexDirection: "column",
		rowGap: { default: "6rem", [WIDE]: "9rem" },
		paddingBlockEnd: "4rem",
	},
	// In the middle of the screen when a link points here, where it is sharp.
	note: { scrollMarginBlockStart: "30vh" },
	date: {
		display: "block",
		paddingBlockStart: { default: 0, [WIDE]: "0.7rem" },
		marginBlockEnd: { default: spacingVars["--spacing-1"], [WIDE]: 0 },
		fontSize: "0.875rem",
		lineHeight: 1.5,
		color: colorVars["--color-text-secondary"],
	},
});

/** The notes, one under the other. */
export function NotesTimeline({ children }: { children?: ReactNode }) {
	return <div {...stylex.props(styles.list)}>{children}</div>;
}

/** One note: its date in the margin and its body, set large (global.css, "Thoughts"). */
export function NoteEntry({
	locale = DEFAULT_LOCALE,
	id,
	date,
	look,
	children,
}: {
	/** The note's slug: notes have no page of their own, so links go to `/notes#slug`. */
	id?: string;
	locale?: Locale;
	date?: Date | string | null;
	/** What it is made of decides how it is set (`lookOf`). */
	look?: ThoughtLook;
	children?: ReactNode;
}) {
	return (
		<article id={id} data-note data-look={look} {...stylex.props(styles.note)}>
			<Split
				margin={
					date ? (
						<time dateTime={new Date(date).toISOString()} {...stylex.props(styles.date)}>
							{formatDate(date, locale)}
						</time>
					) : null
				}
			>
				{children}
			</Split>
		</article>
	);
}
