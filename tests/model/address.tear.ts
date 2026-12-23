import { TaskHostScheduler } from "@anomaly/tear/host";
import { assert, choice, host, test, type Choice } from "@anomaly/tear/mbt";

import { addressFor, isMadeUp, makeUp } from "../../payload/src/collections/address";

/**
 * Entries that are made, named, given an address by hand and published, one after another, by the
 * code that chooses their address (payload/src/collections/address.ts). The rest is what Payload
 * does: a draft is kept beside its row, whose address stays as it was and has to be the only one.
 */
type Name = "one" | "two" | "three";
type Act =
	| { op: "make" | "publish"; name: Name }
	| { op: "call"; name: Name; title: string }
	| { op: "write"; name: Name; slug: string };

interface Entry {
	row: string;
	slug: string;
	title: string;
	isOut: boolean;
	isByHand: boolean;
}

const BLANK: Entry = { row: "", slug: "", title: "", isOut: false, isByHand: false };

function openList() {
	const tasks = new TaskHostScheduler();
	const entries = new Map<Name, Entry>();
	const problems: string[] = [];
	const others = (name: Name) => [...entries].filter(([one]) => one !== name).map(([, it]) => it);
	const isTaken = (name: Name) => (address: string) =>
		tasks.defer("look", () =>
			others(name).some(({ row, slug }) => row === address || slug === address),
		);
	const keep = (name: Name, part: Partial<Entry>) => {
		const next = { ...BLANK, ...entries.get(name), ...part };
		if (others(name).some(({ row }) => row === next.row)) {
			problems.push(`${next.row} is there twice`);
			return;
		}
		entries.set(name, next);
	};
	/** Payload asks for an address, and refuses one that is taken. */
	const publish = async (name: Name, { slug }: Entry) => {
		if (!isMadeUp(slug) && !(await isTaken(name)(slug))) {
			keep(name, { row: slug, isOut: true });
		}
	};
	const call = async (name: Name, entry: Entry, title: string) => {
		const { isByHand, isOut, slug: value } = entry;
		const slug = await addressFor({ before: entry, isTaken: isTaken(name), title, value });
		if (isOut && slug !== value) {
			problems.push(`${value} was published, and moved to ${slug}`);
		}
		if (!isOut && !isByHand && !slug.startsWith(title.toLowerCase())) {
			problems.push(`${title} has the address ${slug}`);
		}
		keep(name, { slug, title });
	};
	const write = async (name: Name, entry: Entry, value: string) => {
		if (value === entry.slug || (await isTaken(name)(value))) {
			return;
		}
		const { title } = entry;
		const slug = await addressFor({ before: entry, isTaken: isTaken(name), title, value });
		if (slug !== value) {
			problems.push(`${value} was written by hand, and became ${slug}`);
		}
		keep(name, { slug, isByHand: true });
	};
	const act = async (action: Act) => {
		const { name } = action;
		const entry = entries.get(name);
		if (!entry) {
			if (action.op === "make") {
				const slug = makeUp();
				keep(name, { row: slug, slug });
			}
			return;
		}
		if (action.op === "publish") {
			await publish(name, entry);
		} else if (action.op === "call") {
			await call(name, entry, action.title);
		} else if (action.op === "write") {
			await write(name, entry, action.slug);
		}
	};
	return { tasks, problems, act: (action: Act) => tasks.run(() => act(action)) };
}

const list = host<ReturnType<typeof openList>, Act>({
	open: openList,
	act: (app, action) => app.act(action),
	scheduler: ({ tasks }) => tasks,
});

export default test<Act, undefined, { list: typeof list }>({
	id: "address",
	description: "Entries that are made, named and published",
	maxSteps: 14,
	hosts: { list },
	choices: (): Choice<Act>[] =>
		(["one", "two", "three"] as const).flatMap((name) => [
			choice<Act>({ op: "make", name }, 3),
			choice<Act>({ op: "call", name, title: "Cats" }, 2),
			choice<Act>({ op: "call", name, title: "Dogs" }, 2),
			choice<Act>({ op: "write", name, slug: "birds" }),
			choice<Act>({ op: "write", name, slug: "cats" }),
			choice<Act>({ op: "publish", name }, 2),
		]),
	act: (w, action) => {
		w.hosts.list.send(action);
	},
	check: ({ apps: { list: app } }) => {
		assert(app.problems.length === 0, "addresses-are-right", app.problems.join("; "));
	},
});
