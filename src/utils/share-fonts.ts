import geistRanges from "@fontsource-variable/geist/unicode.json";
import chineseRanges from "@fontsource-variable/noto-sans-sc/unicode.json";

/** The files the pages use too, cut up by character. */
const files = import.meta.glob<string>(
	[
		"../../node_modules/@fontsource-variable/geist/files/*-wght-normal.woff2",
		"../../node_modules/@fontsource-variable/noto-sans-sc/files/*-wght-normal.woff2",
	],
	{ query: "?url&no-inline", import: "default", eager: true },
);

export interface Subset {
	name: string;
	url: string;
	unicodeRange: [number, number][];
}

/** "U+4e00-4e02,U+4e07" as pairs of first and last. */
function parseRange(range: string): [number, number][] {
	return range.split(",").map((part) => {
		const [first = "", last = first] = part.replace("U+", "").split("-");
		return [Number.parseInt(first, 16), Number.parseInt(last, 16)];
	});
}

const FAMILIES = [
	{ name: "Geist", folder: "geist", ranges: geistRanges },
	{ name: "Noto Sans SC", folder: "noto-sans-sc", ranges: chineseRanges },
];

/** The font files that hold the characters of a text, as a browser picks them on a page. */
export function subsetsFor(text: string): Subset[] {
	const wanted = new Set(Array.from(text, (char) => char.codePointAt(0) ?? 0));
	return FAMILIES.flatMap(({ name, folder, ranges }) =>
		Object.entries(ranges).flatMap(([subset, range]) => {
			const unicodeRange = parseRange(range);
			const found = [...wanted].filter((code) =>
				unicodeRange.some(([first, last]) => code >= first && code <= last),
			);
			for (const code of found) {
				wanted.delete(code);
			}
			const file = `${folder}-${subset.replaceAll(/[[\]]/gu, "")}-wght-normal.woff2`;
			const url = files[`../../node_modules/@fontsource-variable/${folder}/files/${file}`];
			return found.length > 0 && url ? [{ name, url, unicodeRange }] : [];
		}),
	);
}
