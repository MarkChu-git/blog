import type { CSSProperties } from "react";

/**
 * The site's cat: the painting from the favicon, exactly as painted (`cat.webp` has the same
 * pixels, `cat-small.webp` is the same picture for the masthead). Decoration only, so it is hidden
 * from assistive technology.
 *
 * - `toy`: it can be picked up and thrown; it springs back to its place (src/scripts/cat.ts).
 * - `peek`: it sits behind the lower edge of its box and comes up when the pointer is over it.
 *
 * `size` is any CSS length; the movement is in global.css, "The cat".
 */
export function Cat({
	size,
	toy = false,
	peek = false,
}: {
	size: string;
	toy?: boolean;
	peek?: boolean;
}) {
	return (
		<span
			className={peek ? "cat cat--peek" : "cat"}
			data-cat-toy={toy ? "" : undefined}
			aria-hidden="true"
			style={{ "--cat-size": size } as CSSProperties}
		>
			<img
				src="/cat.webp"
				srcSet="/cat-small.webp 72w, /cat.webp 192w"
				sizes={size}
				alt=""
				width={192}
				height={192}
				decoding="async"
				draggable={false}
			/>
		</span>
	);
}
