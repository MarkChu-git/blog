import { Heading } from "@astryxdesign/core/Heading";
import { colorVars, spacingVars } from "@astryxdesign/core/theme/tokens.stylex";
import * as stylex from "@stylexjs/stylex";
import type { ReactNode } from "react";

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
	header: {
		display: "grid",
		gridTemplateColumns: {
			default: "minmax(0, 1fr)",
			[MEDIUM]: "minmax(0, 1fr) minmax(0, 21rem)",
		},
		columnGap: spacingVars["--spacing-10"],
		rowGap: spacingVars["--spacing-4"],
		alignItems: "end",
		marginBlockEnd: { default: spacingVars["--spacing-10"], [MEDIUM]: "4.5rem" },
	},
	title: {
		display: "flex",
		flexDirection: "column",
		gap: spacingVars["--spacing-2"],
		minWidth: 0,
		// Large type carries its own side bearing; pull it back onto the margin line.
		marginInlineStart: "-0.05em",
	},
	description: {
		margin: 0,
		fontSize: "1rem",
		lineHeight: 1.6,
		color: colorVars["--color-text-secondary"],
		textWrap: "pretty",
		// Sits on the baseline of a one-line title.
		paddingBlockEnd: { default: 0, [MEDIUM]: "0.25rem" },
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

export type EditProps = Partial<{ "data-emdash-ref": string }>;

/** The words at the top of a list (src/utils/page-intro.ts). */
export interface Intro {
	title: string;
	description?: string;
	titleEditProps?: EditProps;
}

/** Title (h1) with an optional description beside it, on the title's last line. */
export function PageHeader({
	title,
	titleEditProps,
	description,
	kicker,
}: {
	title: ReactNode;
	/** What EmDash needs to edit the title on the page. */
	titleEditProps?: EditProps;
	description?: ReactNode;
	/** What kind of page this is ("Tag", "Series"), over the title. */
	kicker?: string;
}) {
	return (
		<header {...stylex.props(styles.header)}>
			<div {...stylex.props(styles.title)}>
				{kicker ? <span {...stylex.props(styles.kicker)}>{kicker}</span> : null}
				<Heading level={1} type="display-2" textWrap="balance">
					{titleEditProps ? <span {...titleEditProps}>{title}</span> : title}
				</Heading>
			</div>
			{description ? <p {...stylex.props(styles.description)}>{description}</p> : null}
		</header>
	);
}
