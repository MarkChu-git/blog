/**
 * What only some pages have is fetched with the first one that has it, when it is near: the cat to
 * play with, the light on the keys, what there is for reading, and films, sounds and other sites.
 * From then on these hear of every page themselves.
 */
import { onPage, whenNear } from "./page";

/** Of a text the whole counts, so that nobody who jumps to its end is there first. */
const inText = (what: string) => `article:has(${what}), ${what}`;

const PARTS: [string, () => Promise<unknown>][] = [
	[
		".wall-face, [data-keycap]",
		async () => {
			await import("./lights");
		},
	],
	[
		"[data-cat-toy]",
		async () => {
			await import("../features/cat/toy");
		},
	],
	[
		inText(".code-block, .prose img, .article-zoom"),
		async () => {
			await import("../features/article/article");
		},
	],
	[
		".reading-progress",
		async () => {
			await import("../features/article/progress");
		},
	],
	[
		"article .prose",
		async () => {
			await import("../features/article/quote");
		},
	],
	[
		inText(".prose :is(video, .sound, .song, .embed, .insta, .telegram)"),
		async () => {
			await import("./blocks");
		},
	],
];

for (const [what, fetchIt] of PARTS) {
	let isHere = false;
	onPage((page, gone) => {
		if (!isHere) {
			whenNear(page.querySelectorAll(what), gone, () => {
				isHere = true;
				fetchIt().catch(() => null); // Offline, say: the page can be read without it.
			});
		}
	});
}
