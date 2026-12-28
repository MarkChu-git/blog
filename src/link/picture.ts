import { isSigned, sign } from "./signed";

/**
 * The picture a page has for its links (`og:image`) lies at that page's own site. Readers get it
 * from here, small and as WebP, so nobody they only read about sees them.
 */
const ROUTE = "/og/link.webp";
const WHAT = "picture of a link";
/** On a card, there on a sharp screen, and across the text. */
const WIDTHS = [400, 800, 1360] as const;

/** The addresses of such a picture on this site. */
export async function linkPicture(src: string): Promise<{ src: string; srcSet: string }> {
	const signature = await sign(WHAT, src);
	const at = (width: number) =>
		`${ROUTE}?${new URLSearchParams({ src, w: String(width), sign: signature }).toString()}`;
	return {
		src: at(WIDTHS[1]),
		srcSet: WIDTHS.map((width) => `${at(width)} ${width}w`).join(", "),
	};
}

/** What is asked for, if it was this site that wrote the address. */
export async function readPicture(
	asked: URLSearchParams,
): Promise<{ src: string; width: number } | null> {
	const src = asked.get("src") ?? "";
	const width = WIDTHS.find((known) => String(known) === asked.get("w"));
	const isOurs = /^https?:\/\//u.test(src) && (await isSigned(WHAT, src, asked.get("sign")));
	return width && isOurs ? { src, width } : null;
}
