import { radiusVars } from "@astryxdesign/core/theme/tokens.stylex";
import * as stylex from "@stylexjs/stylex";
import type { ReactNode } from "react";

import { Cover } from "../Cover";
import { postCoverStyle } from "../motion";
import type { EditAttrs } from "./types";

const styles = stylex.create({
	figure: {
		position: "relative",
		margin: 0,
		overflow: "hidden",
		borderRadius: radiusVars["--radius-container"],
	},
	drawn: { aspectRatio: { default: "3 / 2", "@media (min-width: 800px)": "3 / 1" } },
});

/**
 * The picture under an article's title. The featured image (emdash `Image`, which owns srcset, dark
 * variants and placeholders) is rendered by the page and passed in as children; without one it is
 * the cover drawn from the slug, the same as on the lists.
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
	return children ? (
		<figure
			className="article-zoom"
			style={postCoverStyle(slug)}
			{...stylex.props(styles.figure)}
			{...(edit as object)}
		>
			{children}
		</figure>
	) : (
		<div {...stylex.props(styles.figure, styles.drawn)}>
			<Cover seed={slug} arrive style={postCoverStyle(slug)} />
		</div>
	);
}
