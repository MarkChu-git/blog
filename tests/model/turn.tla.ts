import { LEASE, mayWrite, type Turn } from "../../payload/src/collections/turn.ts";

/**
 * One entry open in two tabs that save by themselves, in every order there is, by the steps of
 * `takeTurn` (payload/src/collections/turn.ts) and of Payload's editor. A tab sends one save at a
 * time. Its answer may be passed over, a save may break off after its turn is taken, and a tab may
 * be loaded again at any time. `turn.dfy` proves the same for any number of tabs and saves, and
 * `turn.tear.ts` runs the code itself.
 */
type Tab = 0 | 1;

interface Form {
	at: "idle" | "read" | "taken";
	seen: number;
	/** The turn of the text it is built upon, whether it has heard of that turn or not. */
	knows: number;
	/** What the save on its way has read: the turn of the stored text, and the last turn taken. */
	stored: number;
	last: Turn;
}

const NAMES = ["a", "b"];
const NOBODY: Turn = { number: 0, tab: "", at: 0 };
const FRESH: Form = { at: "idle", seen: 0, knows: 0, stored: 0, last: NOBODY };
/** How often somebody takes a turn. */
const TURNS = 3;

let forms: Form[] = [FRESH, FRESH];
let last: Turn = NOBODY;
/** The turn of the text that is stored. */
let text = 0;
let isLost = false;

const change = (i: Tab, part: Partial<Form>) => {
	forms = forms.map((form, k) => (k === i ? { ...form, ...part } : form));
};
const rest = { at: "idle", stored: 0, last: NOBODY } as const;

export const load = (i: Tab) => {
	if (forms[i].at !== "idle") {
		return;
	}
	change(i, { seen: text, knows: text });
	// A form that is opened again is another one, with a name of its own.
	if (last.tab === NAMES[i]) {
		last = { ...last, tab: "gone" };
	}
};

export const send = (i: Tab) => {
	if (forms[i].at !== "idle" || last.number >= TURNS) {
		return;
	}
	change(i, { at: "read", stored: text, last });
};

/** Time is only short or long: a turn is fresh, or older than any save can be. */
export const take = (i: Tab) => {
	const form = forms[i];
	if (form.at !== "read") {
		return;
	}
	const save = { tab: NAMES[i], seen: form.seen, stored: form.stored, now: LEASE + 1 };
	if (mayWrite(form.last, save) && last.number === form.last.number) {
		last = { number: last.number + 1, tab: NAMES[i], at: LEASE };
		change(i, { ...rest, at: "taken", stored: last.number });
	} else {
		change(i, rest);
	}
};

/** The editor does not take in the answer when somebody typed meanwhile. */
export const write = (i: Tab, isHeard: boolean) => {
	const form = forms[i];
	if (form.at !== "taken") {
		return;
	}
	if (form.knows !== text) {
		isLost = true;
	}
	text = form.stored;
	change(i, { ...rest, knows: text, seen: isHeard ? text : form.seen });
};

export const breakOff = (i: Tab) => {
	if (forms[i].at !== "taken") {
		return;
	}
	change(i, rest);
};

/** The lease is over. Until then every save that is under way has written or broken off. */
export const wait = () => {
	if (forms.some(({ at }) => at !== "idle")) {
		return;
	}
	last = { ...last, at: 0 };
};

export const nothingIsLost = () => !isLost;
export const theTextHasHadItsTurn = () => text <= last.number;
export const whoWroteLastIsNotStopped = () =>
	forms.every(
		(form, i) =>
			last.tab !== NAMES[i] ||
			mayWrite(last, { tab: NAMES[i], seen: form.seen, stored: text, now: LEASE }),
	);
/** Nobody is locked out: whoever loads the page again can save, at the latest after the lease. */
export const oneCanAlwaysGoOn = () =>
	mayWrite({ ...last, at: 0 }, { tab: "new", seen: text, stored: text, now: LEASE + 1 });
