import { beats } from "../../plugins/blog-blocks/src/link/beats.ts";

/**
 * Three saves that look up one link at a time, in every order there is, by the steps of `lookUp`
 * and `remember` (plugins/blog-blocks/src/link/save.ts). The site answers each of them as it likes.
 * `links.tear.ts` runs the code itself, but only some of the orders.
 */
type Saver = 0 | 1 | 2;
type Answer = "nothing" | "words" | "picture";
type Step = "look" | "ask" | "write" | "read" | "done";

interface Save {
	at: Step;
	/** The revision it knows of, and what the site told it. */
	saw: number;
	answer: Answer;
	/** Whose picture its entry shows; -1 for none. */
	shows: number;
	/** How often it was told that somebody else had written. */
	tries: number;
}

const FRESH: Save = { at: "look", saw: 0, answer: "nothing", shows: -1, tries: 0 };

let memory: { revision: number; answer: Answer; by: number } = {
	revision: 0,
	answer: "nothing",
	by: -1,
};
let saves: Save[] = [FRESH, FRESH, FRESH];
/** Whose pictures are in the media library. */
let library: boolean[] = [false, false, false];

const change = (i: Saver, part: Partial<Save>) => {
	saves = saves.map((save, k) => (k === i ? { ...save, ...part } : save));
};
const keep = (i: Saver, isKept: boolean) => {
	library = library.map((is, k) => (k === i ? isKept : is));
};
const asLink = (answer: Answer) =>
	answer === "nothing" ? undefined : answer === "words" ? {} : { cover: true };
const picture = () => (memory.answer === "picture" ? memory.by : -1);

export const look = (i: Saver) => {
	if (saves[i].at !== "look") {
		return;
	}
	if (memory.answer === "nothing") {
		change(i, { at: "ask", saw: memory.revision });
	} else {
		change(i, { at: "done", shows: picture() });
	}
};

export const ask = (i: Saver, answer: Answer) => {
	if (saves[i].at !== "ask") {
		return;
	}
	change(i, { at: "write", answer });
	if (answer === "picture") {
		keep(i, true);
	}
};

export const write = (i: Saver) => {
	const { at, saw, answer, tries } = saves[i];
	if (at !== "write") {
		return;
	}
	if (saw === memory.revision) {
		memory = { revision: saw + 1, answer, by: i };
		change(i, { at: "done", shows: picture() });
	} else {
		change(i, { at: "read", tries: tries + 1 });
	}
};

export const read = (i: Saver) => {
	const { at, answer } = saves[i];
	if (at !== "read") {
		return;
	}
	if (beats(asLink(answer), asLink(memory.answer))) {
		change(i, { at: "write", saw: memory.revision });
		return;
	}
	if (answer === "picture") {
		keep(i, false);
	}
	change(i, { at: "done", shows: picture() });
};

const isOver = () => saves.every(({ at }) => at === "done");

export const whatIsShownIsThere = () => saves.every(({ shows }) => shows === -1 || library[shows]);
export const noPictureIsLeftOver = () =>
	!isOver() || library.every((is, i) => !is || saves.some(({ shows }) => shows === i));
export const onePictureIsKept = () => !isOver() || library.filter(Boolean).length <= 1;
/** Every new attempt has something better to say, so nobody goes on trying. */
export const nobodyTriesForLong = () => saves.every(({ tries }) => tries <= 2);
