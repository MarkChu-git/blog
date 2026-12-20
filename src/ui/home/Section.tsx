import { Link } from "@astryxdesign/core/Link";
import { colorVars, spacingVars } from "@astryxdesign/core/theme/tokens.stylex";
import * as stylex from "@stylexjs/stylex";
import type { ReactNode } from "react";

import { enter } from "../motion";

const styles = stylex.create({
	label: {
		margin: 0,
		fontFamily: "var(--font-mono, ui-monospace, SFMono-Regular, Menlo, monospace)",
		fontSize: "0.8125rem",
		fontWeight: 500,
		letterSpacing: "0.01em",
		color: colorVars["--color-text-secondary"],
	},
	section: {
		display: "flex",
		flexDirection: "column",
		gap: spacingVars["--spacing-4"],
		marginBlockStart: spacingVars["--spacing-12"],
	},
	head: {
		display: "flex",
		alignItems: "baseline",
		justifyContent: "space-between",
		gap: spacingVars["--spacing-4"],
		paddingBlockEnd: spacingVars["--spacing-3"],
		borderBottomWidth: "1px",
		borderBottomStyle: "solid",
		borderBottomColor: colorVars["--color-border"],
	},
});

/** A titled home section: h2 on the left, "see all" link on the right. */
export function Section({
	title,
	href,
	linkLabel,
	enterIndex,
	children,
}: {
	title: string;
	href: string;
	linkLabel: string;
	/** Stagger slot for the load-in sequence; omit for sections below the fold. */
	enterIndex?: number;
	children?: ReactNode;
}) {
	return (
		<section
			{...(enterIndex === undefined
				? { "data-reveal": "" }
				: { "data-enter": "", style: enter(enterIndex) })}
			{...stylex.props(styles.section)}
		>
			<div {...stylex.props(styles.head)}>
				<h2 aria-label={title} {...stylex.props(styles.label)}>
					<span aria-hidden="true">/</span>
					{title.toLowerCase()}
				</h2>
				<Link href={href} size="sm" color="secondary">
					{linkLabel} <span aria-hidden="true">&rarr;</span>
				</Link>
			</div>
			{children}
		</section>
	);
}
