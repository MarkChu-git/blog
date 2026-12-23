import { TaskHostScheduler } from "@anomaly/tear/host";
import { assert, choice, host, test, type Choice } from "@anomaly/tear/mbt";

import { fillLinks } from "../../plugins/blog-blocks/src/link/save";
import type { LinkBlock } from "../../plugins/blog-blocks/src/link/types";

/**
 * The editor saves while one types, so two saves of one entry can look up the same link at once,
 * and a site can go down between them. tear decides who is served first at every request, every
 * read and every write.
 */
type Context = Parameters<typeof fillLinks>[1];
type Page = "a" | "b";
type Act = { op: "save"; page: Page } | { op: "site"; isDown: boolean };

const addressOf = (page: Page) => `https://example.com/${page}`;

function openEditor() {
	const tasks = new TaskHostScheduler();
	const memory = new Map<string, { value: unknown; revision: string }>();
	/** The pictures in the media library, by the page they are from. */
	const library = new Map<string, string>();
	/** The pictures that saved entries show. */
	const shown = new Set<string>();
	let isDown = false;
	let count = 0;
	const fresh = (kind: string) => `${kind}${++count}`;
	const write = (key: string, value: unknown) => {
		const revision = fresh("r");
		memory.set(key, { value: structuredClone(value), revision });
		return revision;
	};
	const answer = (url: string) => {
		if (isDown) {
			return new Response("", { status: 503 });
		}
		return url.endsWith(".png")
			? new Response(url, { headers: { "content-type": "image/png" } })
			: new Response(`<title>A page</title><meta property="og:image" content="${url}.png">`, {
					headers: { "content-type": "text/html" },
				});
	};
	const ctx = {
		http: { fetch: (url: string) => tasks.defer("fetch", () => answer(url)) },
		kv: {
			get: (key: string) => tasks.defer("read", () => structuredClone(memory.get(key)?.value)),
			getVersioned: (key: string) =>
				tasks.defer("read", () => structuredClone(memory.get(key) ?? null)),
			set: (key: string, value: unknown) => tasks.defer("write", () => write(key, value)),
			compareAndSet: (key: string, expected: string | null, value: unknown) =>
				tasks.defer("write", () =>
					(memory.get(key)?.revision ?? null) === expected
						? { applied: true, revision: write(key, value) }
						: { applied: false },
				),
		},
		log: { warn: () => null },
		media: {
			upload: (_name: string, _type: string, bytes: ArrayBuffer) =>
				tasks.defer("upload", () => {
					const mediaId = fresh("m");
					library.set(mediaId, new TextDecoder().decode(bytes));
					return { mediaId, storageKey: mediaId, url: `/media/${mediaId}` };
				}),
			get: (id: string) => tasks.defer("look", () => (library.has(id) ? { id } : null)),
			delete: (id: string) => tasks.defer("delete", () => library.delete(id)),
		},
	} as unknown as Context;
	return {
		tasks,
		library,
		shown,
		setDown: (value: boolean) =>
			tasks.run(() =>
				tasks.defer("site", () => {
					isDown = value;
				}),
			),
		save: async (page: Page) => {
			const block: LinkBlock = { _type: "linkcard", id: addressOf(page) };
			await tasks.run(() => fillLinks({ content: [block] }, ctx));
			if (block.link?.cover?.id) {
				shown.add(block.link.cover.id);
			}
			return block.link ?? null;
		},
	};
}

const editor = host<ReturnType<typeof openEditor>, Act>({
	open: openEditor,
	act: (app, action) => (action.op === "save" ? app.save(action.page) : app.setDown(action.isDown)),
	scheduler: ({ tasks }) => tasks,
});

export default test<Act, undefined, { editor: typeof editor }>({
	id: "links",
	description: "Saving an entry with links, several times at once",
	maxSteps: 6,
	concurrency: 3,
	hosts: { editor },
	choices: (): Choice<Act>[] => [
		choice<Act>({ op: "save", page: "a" }, 4),
		choice<Act>({ op: "save", page: "b" }),
		choice<Act>({ op: "site", isDown: true }),
		choice<Act>({ op: "site", isDown: false }),
	],
	act: (w, action) => {
		w.hosts.editor.send(action);
	},
	check: ({ apps: { editor: app } }) => {
		for (const id of app.shown) {
			assert(app.library.has(id), "shown-picture-exists", `${id} is shown, but was deleted`);
		}
		for (const id of app.library.keys()) {
			assert(app.shown.has(id), "no-picture-left-over", `nobody shows ${id}`);
		}
		const pages = [...app.library.values()];
		assert(
			new Set(pages).size === pages.length,
			"one-picture-for-a-page",
			`kept twice: ${pages.join(", ")}`,
		);
	},
});
