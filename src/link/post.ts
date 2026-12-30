import { isSigned, sign } from "./signed";
import { knownSite, readUrl } from "./sites";

const WHAT = "post";

/** Where this site shows a post of another one (src/pages/embed/post.astro). */
export const postAddress = async (url: string): Promise<string> =>
	`/embed/post?${new URLSearchParams({ url, sign: await sign(WHAT, url) }).toString()}&theme={theme}`;

/** Which post is asked for, if it was this site that wrote the address. */
export async function readPost(asked: URLSearchParams): Promise<URL | undefined> {
	const address = asked.get("url");
	if (!address) {
		return undefined;
	}
	const url = readUrl(address);
	return url && knownSite(url).player?.here && (await isSigned(WHAT, address, asked.get("sign")))
		? url
		: undefined;
}
