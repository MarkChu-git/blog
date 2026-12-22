import { radiusVars } from "@astryxdesign/core/theme/tokens.stylex";
import * as stylex from "@stylexjs/stylex";
import type { ReactNode } from "react";

import { postCoverStyle } from "../motion";
import type { EditAttrs } from "./types";

const styles = stylex.create({
	figure: {
		position: "relative",
		margin: 0,
		overflow: "hidden",
		borderRadius: radiusVars["--radius-container"],
	},
});

/**
 * The picture under an article's title: the post's featured image (emdash `Image`, which owns
 * srcset, dark variants and placeholders), rendered by the page and passed in as children.
 */
export function ArticleFigure({
	slug,
	edit,
	children,
}: {
	slug: string;
	edit?: EditAttrs;
	children?: ReactNode;
}) {
	// Merged by hand: spreading `stylex.props` after a `className` would drop it.
	const { className } = stylex.props(styles.figure);
	return (
		<figure
			className={`article-zoom ${className ?? ""}`}
			style={postCoverStyle(slug)}
			{...(edit as object)}
		>
			{children}
		</figure>
	);
}
