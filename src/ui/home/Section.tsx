import type { ReactNode } from "react";
import * as stylex from "@stylexjs/stylex";
import { Link } from "@astryxdesign/core/Link";
import { Text } from "@astryxdesign/core/Text";
import {
	colorVars,
	spacingVars,
} from "@astryxdesign/core/theme/tokens.stylex";

const styles = stylex.create({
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
	children,
}: {
	title: string;
	href: string;
	linkLabel: string;
	children?: ReactNode;
}) {
	return (
		<section {...stylex.props(styles.section)}>
			<div {...stylex.props(styles.head)}>
				<Text as="h2" size="sm" weight="medium" color="secondary" display="block">
					{title}
				</Text>
				<Link href={href} size="sm" color="secondary">
					{linkLabel} <span aria-hidden="true">&rarr;</span>
				</Link>
			</div>
			{children}
		</section>
	);
}
