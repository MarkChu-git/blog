import { hostName, knownSite, placeOf, readUrl } from "./sites";
import type { LinkBlock, LinkData } from "./types";

export type { LinkBlock } from "./types";

/** What the address alone gives, for a site that did not answer. */
function byAddress(address: string): LinkData | undefined {
	const url = readUrl(address);
	if (!url) {
		return undefined;
	}
	const { kind, player, name } = knownSite(url);
	const path = decodeURIComponent(url.pathname).replace(/\/$/u, "");
	return {
		from: address,
		url: url.href,
		// A post without its words is nothing to quote.
		kind: kind === undefined || kind === "post" ? "page" : kind,
		site: name ?? hostName(url),
		title: placeOf(url) ?? `${hostName(url)}${path}`,
		player,
	};
}

/** What is stored is only shown as an address when it is one: a script is not. */
const isSafe = ({ url, player }: LinkData) =>
	!!readUrl(url) && (!player || player.src.startsWith("https://"));

/** What to show of a block: what was found out, unless the writer says otherwise. */
export function linkOf({ id = "", link, title, text }: LinkBlock): LinkData | undefined {
	const found = link?.from === id && isSafe(link) ? link : byAddress(id);
	const own = { title: title?.trim(), text: text?.trim() };
	return (
		found && {
			...found,
			...(own.title && { title: own.title }),
			...(own.text && { text: own.text }),
		}
	);
}
