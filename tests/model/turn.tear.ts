import { createRequire } from "node:module";

import { TaskHostScheduler } from "@anomaly/tear/host";
import { assert, choice, host, test, type Choice } from "@anomaly/tear/mbt";

import { LEASE, takeTurn, turnsIn } from "../../payload/src/collections/turn";

/**
 * One entry open in three tabs, saved by the code itself (payload/src/collections/turn.ts) with its
 * own SQL on SQLite, which is what D1 is. Between any two questions to the database another tab may
 * be served. The text is the list of what was typed in it, so what is lost can be named.
 */
type Tab = "a" | "b" | "c";

/** What is used here of Node's SQLite, which the installed types do not know yet. */
interface Sqlite {
	DatabaseSync: new (path: string) => {
		exec: (query: string) => void;
		prepare: (query: string) => { get: (...values: unknown[]) => unknown };
	};
}
const { DatabaseSync } = createRequire(import.meta.url)("node:sqlite") as Sqlite;

type Act = { op: "type" | "breakOff" | "reload"; tab: Tab } | { op: "wait" };

interface Form {
	name: string;
	seen: number;
	text: string[];
	isSaving: boolean;
}

function openEntry() {
	const tasks = new TaskHostScheduler();
	const database = new DatabaseSync(":memory:");
	database.exec("CREATE TABLE turns (id INTEGER PRIMARY KEY, entry TEXT, number, tab TEXT, at)");
	database.exec("CREATE UNIQUE INDEX turns_entry_idx ON turns (entry)");
	const turns = turnsIn({
		prepare: (query) => ({
			bind: (...values) => ({
				first: () => tasks.defer("turn", () => database.prepare(query).get(...values) ?? null),
			}),
		}),
	});
	let stored: { turn: number; text: string[] } = { turn: 0, text: [] };
	const kept = new Set<string>();
	const lost: string[] = [];
	const forms = new Map<Tab, Form>();
	let now = LEASE;
	let count = 0;
	let saving = 0;
	const load = (tab: Tab): Form => {
		const form = {
			name: `${tab}${++count}`,
			seen: stored.turn,
			text: [...stored.text],
			isSaving: false,
		};
		forms.set(tab, form);
		return form;
	};
	const save = async (tab: Tab, breaksOff: boolean) => {
		const form = forms.get(tab) ?? load(tab);
		if (form.isSaving) {
			return "busy";
		}
		form.isSaving = true;
		saving += 1;
		const word = `${tab}${++count}`;
		form.text.push(word);
		const text = [...form.text];
		const before = await tasks.defer("read", () => stored.turn);
		const save_ = { tab: form.name, seen: form.seen, stored: before, now };
		const turn = await takeTurn(turns, "posts:1", save_);
		if (turn !== null && !breaksOff) {
			await tasks.defer("write", () => {
				lost.push(...[...kept].filter((other) => !text.includes(other)));
				stored = { turn, text };
				for (const one of text) {
					kept.add(one);
				}
			});
			// Every other answer comes while somebody types, and is passed over.
			form.seen = count % 2 ? turn : form.seen;
		}
		form.isSaving = false;
		saving -= 1;
		return turn === null ? "refused" : "saved";
	};
	return {
		tasks,
		lost,
		save: (tab: Tab, breaksOff: boolean) => tasks.run(() => save(tab, breaksOff)),
		reload: (tab: Tab) =>
			tasks.run(() =>
				tasks.defer("load", () => {
					if (!forms.get(tab)?.isSaving) {
						load(tab);
					}
				}),
			),
		wait: () =>
			tasks.run(() =>
				tasks.defer("wait", () => {
					now += saving === 0 ? LEASE + 1 : 0;
				}),
			),
	};
}

const entry = host<ReturnType<typeof openEntry>, Act>({
	open: openEntry,
	act: (app, action) => {
		if (action.op === "wait") {
			return app.wait();
		}
		return action.op === "reload"
			? app.reload(action.tab)
			: app.save(action.tab, action.op === "breakOff");
	},
	scheduler: ({ tasks }) => tasks,
});

export default test<Act, undefined, { entry: typeof entry }>({
	id: "turn",
	description: "One entry open in several tabs that save by themselves",
	maxSteps: 12,
	concurrency: 3,
	hosts: { entry },
	choices: (): Choice<Act>[] => [
		...(["a", "b", "c"] as const).flatMap((tab) => [
			choice<Act>({ op: "type", tab }, 4),
			choice<Act>({ op: "reload", tab }, 2),
			choice<Act>({ op: "breakOff", tab }),
		]),
		choice<Act>({ op: "wait" }),
	],
	act: (w, action) => {
		w.hosts.entry.send(action);
	},
	check: ({ apps: { entry: app } }) => {
		assert(app.lost.length === 0, "nothing-is-lost", `written over: ${app.lost.join(", ")}`);
	},
});
