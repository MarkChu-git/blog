import { Heading } from "@astryxdesign/core/Heading";
import { colorVars, spacingVars } from "@astryxdesign/core/theme/tokens.stylex";
import * as stylex from "@stylexjs/stylex";
import type { ReactNode } from "react";

import { hangTitle } from "./optical";

/*
 * The page grid. Titles, covers and lists span the whole 1200px and start where the masthead does.
 * Running text sits in the middle of three columns: a margin for meta, 680px of text, and a gutter.
 * Below 1100px it is all one column.
 */
const WIDE = "@media (min-width: 1100px)";
const MEDIUM = "@media (min-width: 800px)";

const styles = stylex.create({
	base: {
		maxWidth: "calc(1200px + 2 * 1.5rem)",
		marginInline: "auto",
		paddingInline: spacingVars["--spacing-6"],
		paddingBlockStart: { default: spacingVars["--spacing-8"], [MEDIUM]: "5rem" },
		paddingBlockEnd: { default: spacingVars["--spacing-12"], [MEDIUM]: "5rem" },
		boxSizing: "border-box",
		width: "100%",
	},
	split: {
		display: "grid",
		gridTemplateColumns: {
			default: "minmax(0, 680px)",
			[WIDE]: "minmax(0, 1fr) minmax(0, 680px) minmax(0, 1fr)",
		},
		columnGap: spacingVars["--spacing-10"],
		rowGap: spacingVars["--spacing-3"],
	},
	margin: { minWidth: 0 },
	body: { minWidth: 0, gridColumn: { default: "auto", [WIDE]: 2 } },
	column: { maxWidth: "680px" },
	header: {
		display: "grid",
		gridTemplateColumns: {
			default: "minmax(0, 1fr)",
			// As wide as the pictures beside a list (PostIndex), which stand under it.
			[MEDIUM]: "minmax(0, 1fr) minmax(0, 22rem)",
		},
		columnGap: spacingVars["--spacing-10"],
		rowGap: spacingVars["--spacing-4"],
		// The description stands on the last line of the title.
		alignItems: "last baseline",
		marginBlockEnd: { default: spacingVars["--spacing-10"], [MEDIUM]: "4.5rem" },
	},
	title: {
		display: "flex",
		flexDirection: "column",
		gap: spacingVars["--spacing-2"],
		minWidth: 0,
	},
	description: {
		margin: 0,
		fontSize: "1rem",
		lineHeight: 1.6,
		color: colorVars["--color-text-secondary"],
		textWrap: "var(--running-wrap)",
	},
	kicker: {
		fontSize: "0.9375rem",
		fontWeight: 510,
		lineHeight: 1.4,
		color: colorVars["--color-text-accent"],
	},
});

/** The page column: 1200px of content, padded to the masthead's edges. */
export function Container({ children }: { children?: ReactNode }) {
	return <div {...stylex.props(styles.base)}>{children}</div>;
}

/** Running text: something small in the margin, the content in the 680px column. */
export function Split({ margin, children }: { margin?: ReactNode; children?: ReactNode }) {
	return (
		<div {...stylex.props(styles.split)}>
			{margin ? <div {...stylex.props(styles.margin)}>{margin}</div> : null}
			<div {...stylex.props(styles.body)}>{children}</div>
		</div>
	);
}

/** A column as wide as running text that starts where the title does. */
export function Column({ children }: { children?: ReactNode }) {
	return <div {...stylex.props(styles.column)}>{children}</div>;
}

/** The words at the top of a list (src/utils/page-intro.ts). */
export interface Intro {
	title: string;
	description?: string;
}

/** Title (h1) with an optional description beside it, on the title's last line. */
export function PageHeader({
	title,
	description,
	kicker,
}: {
	title: ReactNode;
	description?: ReactNode;
	/** What kind of page this is ("Tag", "Series"), over the title. */
	kicker?: string;
}) {
	return (
		<header {...stylex.props(styles.header)}>
			<div {...stylex.props(styles.title)}>
				{kicker ? <span {...stylex.props(styles.kicker)}>{kicker}</span> : null}
				<Heading level={1} type="display-2" textWrap="balance" style={hangTitle(title)}>
					{title}
				</Heading>
			</div>
			{description ? <p {...stylex.props(styles.description)}>{description}</p> : null}
		</header>
	);
}
