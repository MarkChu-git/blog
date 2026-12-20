import type { ReactNode } from "react";
import * as stylex from "@stylexjs/stylex";
import { Badge } from "@astryxdesign/core/Badge";
import { Heading } from "@astryxdesign/core/Heading";
import { Text } from "@astryxdesign/core/Text";
import {
	colorVars,
	spacingVars,
} from "@astryxdesign/core/theme/tokens.stylex";
import { formatDate } from "../format";

const styles = stylex.create({
	rail: {
		display: "flex",
		flexDirection: "column",
		borderInlineStartWidth: 1,
		borderInlineStartStyle: "solid",
		borderInlineStartColor: colorVars["--color-border"],
	},
	note: {
		position: "relative",
		paddingBlock: spacingVars["--spacing-6"],
		paddingInlineStart: spacingVars["--spacing-6"],
		":hover::before": { backgroundColor: colorVars["--color-accent"] },
		"::before": {
			content: '""',
			position: "absolute",
			insetInlineStart: -1,
			top: `calc(${spacingVars["--spacing-6"]} + 0.55em)`,
			width: spacingVars["--spacing-4"],
			height: 1,
			backgroundColor: colorVars["--color-border-emphasized"],
			transitionProperty: "background-color",
			transitionDuration: "120ms",
		},
	},
	meta: {
		display: "flex",
		alignItems: "center",
		gap: spacingVars["--spacing-3"],
		marginBlockEnd: spacingVars["--spacing-3"],
	},
	title: { marginBlockEnd: spacingVars["--spacing-3"] },
});

const growthLabels: Record<string, string> = {
	seedling: "Seedling",
	budding: "Budding",
	evergreen: "Evergreen",
};

/** Vertical rail that connects the notes. */
export function NotesTimeline({ children }: { children?: ReactNode }) {
	return <div {...stylex.props(styles.rail)}>{children}</div>;
}

/** One note: date, growth stage, optional title, then its body as children. */
export function NoteEntry({
	title,
	date,
	growth,
	titleEditProps,
	children,
}: {
	title?: string | null;
	date?: Date | string | null;
	growth?: string | null;
	titleEditProps?: Partial<{ "data-emdash-ref": string }>;
	children?: ReactNode;
}) {
	return (
		<article {...stylex.props(styles.note)}>
			{date || growth ? (
				<header {...stylex.props(styles.meta)}>
					{date ? (
						<time dateTime={new Date(date).toISOString()}>
							<Text size="sm" color="secondary" hasTabularNumbers>
								{formatDate(date)}
							</Text>
						</time>
					) : null}
					{growth ? (
						<Badge
							label={growthLabels[growth] ?? growth}
							variant={growth === "evergreen" ? "info" : "neutral"}
						/>
					) : null}
				</header>
			) : null}
			{title ? (
				<Heading level={2} weight="semibold" xstyle={styles.title}>
					<span {...titleEditProps}>{title}</span>
				</Heading>
			) : null}
			{children}
		</article>
	);
}
