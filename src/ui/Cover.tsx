import type { CSSProperties } from "react";

export interface CoverImage {
	src: string;
	alt: string;
	width?: number;
	height?: number;
}

/**
 * An entry's own picture beside its title, cropped to fill its parent. Decorative there, since the
 * title says what it leads to. Entries without a picture have no cover: nothing is made up for
 * them.
 */
export function Cover({
	image,
	style,
}: {
	image: CoverImage;
	/** The shared-element name, so a list's cover grows into the page's. */
	style?: CSSProperties;
}) {
	return (
		<span className="cover" aria-hidden="true" style={style}>
			<img
				src={image.src}
				alt=""
				width={image.width}
				height={image.height}
				loading="lazy"
				decoding="async"
			/>
		</span>
	);
}
