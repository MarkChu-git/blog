import { Heading } from "@astryxdesign/core/Heading";
import { Text } from "@astryxdesign/core/Text";
import { spacingVars } from "@astryxdesign/core/theme/tokens.stylex";
import * as stylex from "@stylexjs/stylex";

import { enter, postTitleStyle } from "../motion";
import type { EditAttrs } from "./types";

const styles = stylex.create({
	header: {
		display: "flex",
		flexDirection: "column",
		gap: spacingVars["--spacing-3"],
		marginBlockEnd: spacingVars["--spacing-10"],
	},
	// The side column already shows these on desktop.
	line: {
		display: { default: "block", "@media (min-width: 1100px)": "none" },
	},
});

export interface ArticleHeaderProps {
	/** Post slug: ties the h1 to its row on the list pages (shared-element transition). */
	slug?: string;
	title: string;
	excerpt?: string | null;
	date: string | null;
	dateTime: string | null;
	readingTime: number;
	editTitle?: EditAttrs;
	editExcerpt?: EditAttrs;
}

/** Date line (narrow screens only), the one h1, and the excerpt. */
export function ArticleHeader({
	slug,
	title,
	excerpt,
	date,
	dateTime,
	readingTime,
	editTitle,
	editExcerpt,
}: ArticleHeaderProps) {
	return (
		<header {...stylex.props(styles.header)}>
			<div {...stylex.props(styles.line)}>
				<Text size="sm" color="disabled">
					{date ? <time dateTime={dateTime ?? undefined}>{date}</time> : null}
					{date ? " · " : null}
					{readingTime} min read
				</Text>
			</div>
			<Heading
				level={1}
				type="display-2"
				textWrap="balance"
				style={postTitleStyle(slug ?? null)}
				{...(editTitle as object)}
			>
				{title}
			</Heading>
			{excerpt ? (
				<Text
					as="p"
					type="large"
					weight="normal"
					color="secondary"
					textWrap="pretty"
					data-enter=""
					style={enter(1)}
					{...(editExcerpt as object)}
				>
					{excerpt}
				</Text>
			) : null}
		</header>
	);
}
