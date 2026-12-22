import { Heading } from "@astryxdesign/core/Heading";
import { Link } from "@astryxdesign/core/Link";
import { spacingVars } from "@astryxdesign/core/theme/tokens.stylex";
import * as stylex from "@stylexjs/stylex";
import type { ReactNode } from "react";

const styles = stylex.create({
	section: {
		display: "flex",
		flexDirection: "column",
		gap: spacingVars["--spacing-6"],
		marginBlockStart: { default: "4.5rem", "@media (min-width: 800px)": "7rem" },
	},
	head: {
		display: "flex",
		alignItems: "baseline",
		justifyContent: "space-between",
		flexWrap: "wrap",
		gap: spacingVars["--spacing-4"],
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
			<div data-section-head {...stylex.props(styles.head)}>
				<Heading level={2} type="display-3">
					{title}
				</Heading>
				<Link href={href} color="secondary">
					{linkLabel}{" "}
					<span aria-hidden="true" data-arrow="">
						&rarr;
					</span>
				</Link>
			</div>
			{children}
		</section>
	);
}
