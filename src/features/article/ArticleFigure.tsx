import { colorVars, radiusVars } from "@astryxdesign/core/theme/tokens.stylex";
import * as stylex from "@stylexjs/stylex";
import type { ReactNode } from "react";

import { postCoverStyle } from "../../ui/motion";
import type { Picture } from "../../utils/cover-image";

const styles = stylex.create({
	figure: { margin: 0 },
	frame: {
		position: "relative",
		overflow: "hidden",
		// On a phone it goes from edge to edge, like the pictures in the text (Prose.astro).
		marginInline: "calc(-1 * var(--bleed, 0px))",
		borderRadius: { default: 0, "@media (min-width: 640px)": radiusVars["--radius-container"] },
	},
	picture: { display: "block", width: "100%", height: "auto" },
	words: {
		marginBlockStart: "0.75rem",
		color: colorVars["--color-text-secondary"],
		fontSize: "0.875rem",
		lineHeight: 1.5,
		textWrap: "var(--running-wrap)",
	},
});

export interface ArticleFigureProps {
	slug: string;
	image: Picture;
	/** What is said under it (src/components/CoverWords.astro). */
	children?: ReactNode;
}

/** The picture under an article's title, whole: what the post has as its cover. */
export function ArticleFigure({ slug, image, children }: ArticleFigureProps) {
	// Merged by hand: spreading `stylex.props` after a `className` would drop it.
	const { className } = stylex.props(styles.frame);
	return (
		<figure {...stylex.props(styles.figure)}>
			<div className={`article-zoom ${className ?? ""}`} style={postCoverStyle(slug)}>
				<img
					src={image.src}
					srcSet={image.srcSet}
					sizes={image.srcSet ? "(min-width: 1250px) 1200px, 100vw" : undefined}
					alt={image.alt}
					width={image.width}
					height={image.height}
					fetchPriority="high"
					decoding="sync"
					{...stylex.props(styles.picture)}
				/>
			</div>
			{children ? (
				<figcaption data-cover-words="" {...stylex.props(styles.words)}>
					{children}
				</figcaption>
			) : null}
		</figure>
	);
}
