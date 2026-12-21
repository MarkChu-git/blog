import { Heading } from "@astryxdesign/core/Heading";
import { colorVars, spacingVars } from "@astryxdesign/core/theme/tokens.stylex";
import * as stylex from "@stylexjs/stylex";
import type { ReactNode } from "react";

import { Split } from "../Container";
import { formatDate } from "../format";
import { StatusMark, type Level } from "../StatusMark";

const WIDE = "@media (min-width: 1100px)";

const styles = stylex.create({
	list: { display: "flex", flexDirection: "column" },
	note: {
		borderTopWidth: "1px",
		borderTopStyle: "solid",
		borderTopColor: colorVars["--color-border"],
		paddingBlockStart: spacingVars["--spacing-8"],
		paddingBlockEnd: spacingVars["--spacing-10"],
		// Clear of the sticky masthead when a link points here.
		scrollMarginBlockStart: "4.5rem",
	},
	meta: {
		display: "flex",
		flexDirection: { default: "row", [WIDE]: "column" },
		flexWrap: "wrap",
		columnGap: spacingVars["--spacing-4"],
		rowGap: spacingVars["--spacing-1"],
		// The date stays beside a long note.
		position: { default: "static", [WIDE]: "sticky" },
		top: "5.5rem",
		paddingBlockStart: { default: 0, [WIDE]: "0.35rem" },
	},
	date: { fontSize: "0.875rem", lineHeight: 1.5, color: colorVars["--color-text-secondary"] },
	title: {
		marginBlockEnd: spacingVars["--spacing-3"],
		fontSize: "clamp(1.25rem, 1.2rem + 0.3vw, 1.5rem)",
		lineHeight: 1.3,
		letterSpacing: "-0.02em",
	},
});

const growthMarks: Record<string, { label: string; level: Level } | undefined> = {
	seedling: { label: "Seedling", level: 1 },
	budding: { label: "Budding", level: 2 },
	evergreen: { label: "Evergreen", level: 3 },
};

/** The notes, one under the other. */
export function NotesTimeline({ children }: { children?: ReactNode }) {
	return <div {...stylex.props(styles.list)}>{children}</div>;
}

/** One note: date and growth stage in the margin, optional title, then its body as children. */
export function NoteEntry({
	id,
	title,
	date,
	growth,
	titleEditProps,
	children,
}: {
	/** The note's slug: notes have no page of their own, so links go to `/notes#slug`. */
	id?: string;
	title?: string | null;
	date?: Date | string | null;
	growth?: string | null;
	titleEditProps?: Partial<{ "data-emdash-ref": string }>;
	children?: ReactNode;
}) {
	return (
		<article id={id} {...stylex.props(styles.note)}>
			<Split
				margin={
					date || growth ? (
						<header {...stylex.props(styles.meta)}>
							{date ? (
								<time dateTime={new Date(date).toISOString()} {...stylex.props(styles.date)}>
									{formatDate(date)}
								</time>
							) : null}
							{growth ? (
								<StatusMark
									label={growthMarks[growth]?.label ?? growth}
									level={growthMarks[growth]?.level ?? 0}
									accent={growth === "evergreen"}
								/>
							) : null}
						</header>
					) : null
				}
			>
				{title ? (
					<Heading level={2} weight="semibold" xstyle={styles.title}>
						<span {...titleEditProps}>{title}</span>
					</Heading>
				) : null}
				{children}
			</Split>
		</article>
	);
}
