import type { ReactNode } from "react";
import * as stylex from "@stylexjs/stylex";
import { Heading } from "@astryxdesign/core/Heading";
import { Text } from "@astryxdesign/core/Text";
import { spacingVars } from "@astryxdesign/core/theme/tokens.stylex";

const styles = stylex.create({
	base: {
		marginInline: "auto",
		paddingInline: spacingVars["--spacing-6"],
		paddingBlockStart: spacingVars["--spacing-12"],
		paddingBlockEnd: spacingVars["--spacing-8"],
		boxSizing: "border-box",
		width: "100%",
	},
	content: { maxWidth: "calc(680px + 2 * 1.5rem)" },
	wide: { maxWidth: "calc(1200px + 2 * 1.5rem)" },
	header: {
		display: "flex",
		flexDirection: "column",
		gap: spacingVars["--spacing-2"],
		marginBlockEnd: spacingVars["--spacing-10"],
	},
});

/** Page column. `content` is the 680px reading column, `wide` the 1200px grid. */
export function Container({
	width = "content",
	children,
}: {
	width?: "content" | "wide";
	children?: ReactNode;
}) {
	return <div {...stylex.props(styles.base, styles[width])}>{children}</div>;
}

/** Title (h1) with an optional one-line description. */
export function PageHeader({
	title,
	description,
}: {
	title: ReactNode;
	description?: ReactNode;
}) {
	return (
		<header {...stylex.props(styles.header)}>
			<Heading level={1} type="display-3">
				{title}
			</Heading>
			{description ? (
				<Text type="large" weight="normal" color="secondary">
					{description}
				</Text>
			) : null}
		</header>
	);
}
