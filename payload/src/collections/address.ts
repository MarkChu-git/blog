/**
 * What the address of an entry is made from, and when. Payload makes it once, and an entry is saved
 * from the moment it is opened, before it has a title: it would be `posts-1` for good. Here it
 * follows the title until the entry is first published, unless somebody has written one.
 *
 * `tests/model/address.tear.ts` (in the parent) runs this through random orders of writing.
 */
export interface Before {
	slug?: string | null;
	title?: string | null;
	/** Published now, or at any time before. */
	isOut: boolean;
}

const MADE_UP = /^draft-[\da-f]{12}$/u;

/**
 * For an entry without a title. Never the same twice: the row of an entry keeps its first address
 * until it is published, and no other entry can be made with that one.
 */
export const makeUp = () => `draft-${crypto.randomUUID().slice(-12)}`;
export const isMadeUp = (address: unknown) => typeof address === "string" && MADE_UP.test(address);

/** Letters and numbers with hyphens between them. Nothing from a title with Chinese in it. */
export const slugify = (text: unknown): string =>
	typeof text !== "string" || /\p{Script=Han}/u.test(text)
		? ""
		: text
				.normalize("NFKD")
				.replaceAll(/[\u0300-\u036F'’]/gu, "")
				.toLowerCase()
				.replaceAll(/[^\da-z]+/gu, "-")
				.replaceAll(/^-|-$/gu, "");

/** `address` was made from this and not written by hand; a number at its end tells two apart. */
const isMadeFrom = (address: string, name: string) =>
	name !== "" && address.startsWith(name) && /^(?:-\d+)?$/u.test(address.slice(name.length));

export async function addressFor({
	before,
	isTaken,
	title,
	value,
}: {
	before?: Before;
	/** By another entry: by its row, which is what is on the site, or by its draft. */
	isTaken: (address: string) => Promise<boolean>;
	title?: string | null;
	value: string;
}): Promise<string> {
	const wanted = slugify(title);
	const isByHand =
		value !== (before?.slug ?? value) ||
		!(isMadeUp(value) || isMadeFrom(value, slugify(before?.title)));
	if (!wanted || before?.isOut || isByHand || isMadeFrom(value, wanted)) {
		return value;
	}
	for (let count = 0; count < 50; count += 1) {
		const address = count === 0 ? wanted : `${wanted}-${count}`;
		if (!(await isTaken(address))) {
			return address;
		}
	}
	return value;
}
