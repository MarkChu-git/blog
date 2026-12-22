import { getImage } from "astro:assets";

import { toImage, type ShowcaseImage } from "../ui/showcase/media";

/** From a thumbnail on an ordinary screen to a project card on a sharp one. */
const LIST = [176, 352, 704, 1200];
/** The picture at the top of a project's page. */
export const HERO = [704, 1200, 1800, 2400];

/**
 * An entry's picture in the sizes it is shown in, made by Astro's image service (Cloudflare Images
 * in production), so that a thumbnail does not cost a whole photograph. It stays the uploaded file
 * where the service cannot help: without known dimensions, or from a host it may not read. EmDash's
 * own `<Image>` does the same for the pictures of an article, but it is an Astro component and
 * these are drawn by React.
 */
export async function coverImage(
	value: unknown,
	page: URL,
	widths: number[] = LIST,
): Promise<ShowcaseImage | undefined> {
	const image = toImage(value);
	if (!image?.width || !image.height) {
		return image;
	}
	const { width, height } = image;
	const source = new URL(image.src, page).href;
	const fitting = widths.filter((w) => w < width);
	try {
		const resized = await getImage({
			src: source,
			width: Math.min(width, 1200),
			height: Math.round((height * Math.min(width, 1200)) / width),
			widths: fitting.length < widths.length ? [...fitting, width] : fitting,
			format: "webp",
		});
		return resized.src === source
			? image
			: { ...image, src: resized.src, srcSet: resized.srcSet.attribute };
	} catch {
		return image;
	}
}
