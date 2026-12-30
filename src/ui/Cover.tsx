import type { CSSProperties } from "react";

import type { Picture } from "../utils/cover-image";

export type CoverImage = Picture;

/**
 * An entry's own picture beside its title, cropped to fill its parent. Decorative there, since the
 * title says what it leads to. Entries without a picture have no cover: nothing is made up for
 * them.
 */
export function Cover({
	image,
	sizes,
	keycap = false,
	style,
}: {
	image: CoverImage;
	/** How wide it is shown, as in `<img sizes>`. */
	sizes: string;
	/** Printed on a key like those of the wall (src/features/series/keycap/). */
	keycap?: boolean;
	/** The shared-element name, so a list's cover grows into the page's. */
	style?: CSSProperties;
}) {
	return (
		<span className="cover" data-keycap={keycap ? "" : undefined} aria-hidden="true" style={style}>
			<img
				src={image.src}
				srcSet={image.srcSet}
				sizes={image.srcSet ? sizes : undefined}
				alt=""
				width={image.width}
				height={image.height}
				loading="lazy"
				decoding="async"
			/>
		</span>
	);
}
