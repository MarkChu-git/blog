import type { ReactNode } from "react";
import * as stylex from "@stylexjs/stylex";
import {
	colorVars,
	radiusVars,
	spacingVars,
} from "@astryxdesign/core/theme/tokens.stylex";
import type { EditAttrs } from "./types";

const styles = stylex.create({
	figure: {
		margin: 0,
		marginBlockEnd: spacingVars["--spacing-10"],
		overflow: "hidden",
		borderRadius: radiusVars["--radius-container"],
		borderWidth: "1px",
		borderStyle: "solid",
		borderColor: colorVars["--color-border"],
	},
});

/**
 * Frame for the featured image. The image itself (emdash `Image`, which owns
 * srcset, dark variants and placeholders) is rendered by the page and passed
 * in as children; the frame clips it to the radius and hairline border.
 */
export function ArticleFigure({ edit, children }: { edit?: EditAttrs; children?: ReactNode }) {
	return (
		<figure className="article-zoom" {...stylex.props(styles.figure)} {...(edit as object)}>
			{children}
		</figure>
	);
}
