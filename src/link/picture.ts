import { Buffer } from "node:buffer";

import { env } from "cloudflare:workers";

/**
 * The picture a page has for its links (`og:image`) lies at that page's own site. Readers get it
 * from here, small and as WebP, so nobody they only read about sees them. The address is signed, or
 * anybody could have pictures of theirs fetched and drawn here.
 */
const ROUTE = "/og/link.webp";
/** On a card, there on a sharp screen, and across the text. */
const WIDTHS = [400, 800, 1360] as const;

const bytes = (text: string) => new TextEncoder().encode(text);

const signer = () =>
	crypto.subtle.importKey(
		"raw",
		bytes(`picture of a link:${env.INKSTONE_KEY}`),
		{ name: "HMAC", hash: "SHA-256" },
		false,
		["sign", "verify"],
	);

/** The addresses of such a picture on this site. */
export async function linkPicture(src: string): Promise<{ src: string; srcSet: string }> {
	const signature = await crypto.subtle.sign("HMAC", await signer(), bytes(src));
	const sign = Buffer.from(signature).toString("hex");
	const at = (width: number) =>
		`${ROUTE}?${new URLSearchParams({ src, w: String(width), sign }).toString()}`;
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
	const sign = asked.get("sign") ?? "";
	const width = WIDTHS.find((known) => String(known) === asked.get("w"));
	if (!width || !/^[\da-f]{64}$/u.test(sign) || !/^https?:\/\//u.test(src)) {
		return null;
	}
	const isOurs = await crypto.subtle.verify(
		"HMAC",
		await signer(),
		Buffer.from(sign, "hex"),
		bytes(src),
	);
	return isOurs ? { src, width } : null;
}
