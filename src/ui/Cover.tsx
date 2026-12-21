import type { CSSProperties } from "react";

import { compose } from "./cover";

export interface CoverImage {
	src: string;
	alt: string;
	width?: number;
	height?: number;
}

/**
 * The picture of an entry: its own image, or a composition of blocks drawn from its slug
 * (cover.ts). Decorative, since the title is always next to it. It fills its parent, and its blocks
 * change places when the nearest [data-cover-host] (or the cover itself) is hovered or focused;
 * that part is CSS (global.css, "Covers").
 */
export function Cover({
	seed,
	image,
	arrive = false,
	style,
}: {
	seed: string;
	image?: CoverImage;
	/**
	 * The picture at the top of a page: its keys fall into place on load, and it catches the light of
	 * the pointer (src/scripts/motion.ts).
	 */
	arrive?: boolean;
	/** The shared-element name, so a list's cover grows into the page's. */
	style?: CSSProperties;
}) {
	return (
		<span
			className={arrive ? "cover cover--arrive" : "cover"}
			data-light={arrive ? "" : undefined}
			aria-hidden="true"
			style={style}
		>
			{image ? (
				<img
					src={image.src}
					alt=""
					width={image.width}
					height={image.height}
					loading="lazy"
					decoding="async"
				/>
			) : (
				compose(seed).map((b, i) => (
					<span
						// oxlint-disable-next-line react/no-array-index-key -- a fixed set of seven blocks
						key={i}
						className={`key key--${b.tone} cover-block`}
						style={
							{
								"--x": b.x,
								"--y": b.y,
								"--w": b.w,
								"--h": b.h,
								"--to-x": b.to.x,
								"--to-y": b.to.y,
								"--to-w": b.to.w,
								"--to-h": b.to.h,
								"--i": i,
							} as CSSProperties
						}
					/>
				))
			)}
		</span>
	);
}
