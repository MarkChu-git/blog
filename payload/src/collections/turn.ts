/**
 * The same entry can be open in two tabs, and each saves by itself while one types. The last save
 * would win, and what was written in the other tab would be gone without a word: Payload's own
 * check for this is off wherever saving is automatic.
 *
 * So every save takes a turn first. Turns are numbered, and the text carries the number of the turn
 * it was written in. `tests/model/turn.tla.ts` and `turn.tear.ts` (in the parent) check what is
 * here, and `tests/model/turn.dfy` proves the rule for any number of tabs and saves.
 */
export interface Turn {
	number: number;
	/** Who took it: one form in one tab of a browser. */
	tab: string;
	at: number;
}

export interface Save {
	/** Left out by whoever does not ask, such as a script or the restoring of a version. */
	tab?: string | null;
	/** The turn of the text that was opened in this tab, or that it last heard of. */
	seen: number;
	/** The turn of the text that is stored. */
	stored: number;
	now: number;
}

/** No save takes this long. One that has not written by then never will. */
export const LEASE = 10_000;

/**
 * Whether a save may write. The tab that wrote last always may, even when it has not heard of its
 * own turn: the editor passes over the answer to a save when somebody typed meanwhile. Any other
 * has to have seen the last turn, or the text that is there when that turn came to nothing.
 */
export const mayWrite = (last: Turn, save: Save): boolean =>
	last.tab === save.tab ||
	save.seen === last.number ||
	(save.seen === save.stored && save.now - last.at > LEASE);

export interface Turns {
	read(entry: string): Promise<Turn | null>;
	/** False when somebody else was first. */
	take(entry: string, turn: Turn): Promise<boolean>;
}

/** The number of the turn, or null for a save that would write over something it has not seen. */
export async function takeTurn(turns: Turns, entry: string, save: Save): Promise<number | null> {
	const last = await turns.read(entry);
	if (last && save.tab && !mayWrite(last, save)) {
		return null;
	}
	const number = Math.max(last?.number ?? 0, save.stored) + 1;
	const isTaken = await turns.take(entry, { number, tab: save.tab ?? "", at: save.now });
	return isTaken ? number : null;
}

interface Database {
	prepare(query: string): {
		bind(...values: unknown[]): {
			first(): Promise<unknown>;
		};
	};
}

/** The turns in the table of the collection `turns`. Numbers only rise, so each is taken once. */
export const turnsIn = (database: Database): Turns => ({
	read: async (entry) =>
		(await database
			.prepare("SELECT number, tab, at FROM turns WHERE entry = ?1")
			.bind(entry)
			.first()) as Turn | null,
	take: async (entry, { number, tab, at }) =>
		(await database
			.prepare(
				`INSERT INTO turns (entry, number, tab, at) VALUES (?1, ?2, ?3, ?4)
				ON CONFLICT (entry) DO UPDATE SET number = ?2, tab = ?3, at = ?4 WHERE number = ?2 - 1
				RETURNING number`,
			)
			.bind(entry, number, tab, at)
			.first()) !== null,
});
