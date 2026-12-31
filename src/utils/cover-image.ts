import { getImage, inferRemoteSize } from "astro:assets";

import type { Cover } from "../inkstone/entries";

/** A picture as the components show it. */
export interface Picture {
	src: string;
	alt: string;
	/** The same picture in other sizes, where there are any. */
	srcSet?: string;
	width?: number;
	height?: number;
}

/** From a thumbnail on an ordinary screen to a card on a sharp one. */
const LIST = [176, 352, 704, 1200];
/** The picture at the top of a page. */
export const HERO = [704, 1200, 1800, 2400];
/** One in a text, whose column is 680px wide. */
const TEXT = [480, 680, 1360];

/** What the lists show of a picture, and the cards of series. */
const LANDSCAPE = 3 / 2;
export const WIDE = 2;

/**
 * Unsplash, where Inkstone finds photographs. Its terms want them shown from its own address, and
 * that makes them in any size: so they do not go through the image service here.
 */
const isUnsplash = (src: string) => /^https:\/\/(?:images|plus)\.unsplash\.com\//u.test(src);

/** One that was cut in Inkstone says how large it is in its address. */
function cutSize(src: string): { width: number; height: number } | undefined {
	const { searchParams: said } = new URL(src);
	const [width, height] = [Number(said.get("w")), Number(said.get("h"))];
	return isUnsplash(src) && said.get("fit") === "crop" && width > 0 && height > 0
		? { width, height }
		: undefined;
}

/** The same photograph there in another size, in the shape of its file where no height is said. */
function inSize(src: string, width: number, height?: number): string {
	const url = new URL(src);
	// Either would make it another size than this one.
	url.searchParams.delete("dpr");
	url.searchParams.delete("h");
	url.searchParams.set("w", String(width));
	if (height) {
		url.searchParams.set("fit", "crop");
		url.searchParams.set("h", String(height));
	}
	return url.href;
}

/** Smaller ones of a photograph there whose shape nobody knows: it stays as it is. */
const narrower = (src: string, widths: number[]) =>
	widths.map((width) => `${inSize(src, width)} ${width}w`).join(", ");

/** The same shape at every width. Where it is cut, and around what, stays as it was chosen. */
function atUnsplash({ src, alt }: Cover, width: number, height: number, widths: number[]): Picture {
	const at = (w: number) => inSize(src, w, Math.round((w * height) / width));
	const srcSet = widths.map((w) => `${at(w)} ${w}w`).join(", ");
	return { src: at(width), alt, srcSet, width, height };
}

async function resized(
	{ src, alt }: Cover,
	width: number,
	height: number,
	widths: number[],
): Promise<Picture> {
	if (isUnsplash(src)) {
		return atUnsplash({ src, alt }, width, height, widths);
	}
	const image = await getImage({ src, width, height, widths, fit: "cover", format: "webp" });
	// From a host it may not read, the image service leaves a picture as it is.
	return image.src === src
		? { src, alt }
		: { src: image.src, alt, srcSet: image.srcSet.attribute, width, height };
}

/**
 * A picture from Inkstone in the sizes it is shown in and cut to the shape it has there, made by
 * Astro's image service (Cloudflare Images in production), so that a thumbnail does not cost a
 * whole photograph. Its own size is not asked for: a list would have to look at every file.
 */
export async function coverImage(
	cover: Cover | undefined,
	ratio = LANDSCAPE,
	widths = LIST,
): Promise<Picture | undefined> {
	const width = Math.min(widths.at(-1) ?? 1200, 1200);
	return cover && (await resized(cover, width, Math.round(width / ratio), widths));
}

/**
 * The same for a picture that is shown whole. Inkstone does not always say how large one is, and
 * without that the text under it jumps when it arrives, so the beginning of the file is read.
 */
export async function wholeImage(
	cover: Cover,
	widths = TEXT,
	known?: { width: number; height: number },
): Promise<Picture> {
	try {
		const { width, height } = known ?? cutSize(cover.src) ?? (await inferRemoteSize(cover.src));
		const fitting = widths.filter((w) => w < width);
		const sizes = fitting.length < widths.length ? [...fitting, width] : fitting;
		// Its shape is said in any case, also of a file that is shown as it is.
		return { ...(await resized(cover, width, height, sizes)), width, height };
	} catch {
		// Gone, or no picture Astro knows: the browser may still.
		return isUnsplash(cover.src)
			? { ...cover, srcSet: narrower(cover.src, widths) }
			: { ...cover, ...known };
	}
}

/**
 * When a picture is fetched: at once if it is on the screen from the start, or else when it is
 * near. One that is there by the first paint is painted with it, not a moment later.
 */
export const loadingOf = (isFirst = false) =>
	isFirst
		? ({ loading: "eager", fetchpriority: "high", decoding: "sync" } as const)
		: ({ loading: "lazy", decoding: "async" } as const);
