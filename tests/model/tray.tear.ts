import { assert, choice, expect, host, test, type Choice } from "@anomaly/tear/mbt";

import { box, openPage } from "./page";

/**
 * The masthead's tray and the key that slides along it (src/features/masthead/tray.ts, slide.ts),
 * the real scripts on a page without layout. Whatever somebody does, in whatever order and however
 * far the transitions have come, the tray has to end up where it belongs.
 */
type Act =
	| { op: "scroll"; to: number }
	| { op: "point"; isOver: boolean }
	| { op: "focus"; isIn: boolean }
	| { op: "press"; key: number; by: "mouse" | "touch" }
	| { op: "move"; to: number; isFar?: boolean }
	| { op: "release" }
	| { op: "cancel" }
	| { op: "escape" }
	| { op: "leave" }
	| { op: "wait"; part: number };

const KEYS = 4;
const middleOf = (i: number) => 50 + i * 100;
const TRANSITION = 1;

const HTML = `<div data-tray><div class="border-glow-card"><ul>${Array.from(
	{ length: KEYS },
	(_, i) =>
		`<li data-slides><a data-stop href="#${i}"${i === 1 ? ' aria-current="page"><span data-mark></span' : ""}>${i}</a></li>`,
).join("")}</ul></div></div>`;

/** A transition of the browser: under way until it is where it should be, and it says so then. */
function transition(goal: () => string, done: () => void) {
	let from = goal();
	let left = 0;
	let way = from;
	const look = () => {
		const to = goal();
		if (to !== way) {
			// Turned round half way, it has only as far to go back as it has come.
			left = to === from ? TRANSITION - left : TRANSITION;
			from = way;
			way = to;
		}
		return left;
	};
	return {
		isRunning: () => look() > 0,
		run: (part: number) => {
			if (look() > 0) {
				left = Math.max(0, left - part);
				if (left === 0) {
					from = way;
					done();
				}
			}
		},
	};
}

// The scripts look for their part of the page when they are loaded: here there is none yet.
openPage("");
const { setupTray } = await import("../../src/features/masthead/tray");
const { setupSlide } = await import("../../src/features/masthead/slide");

function openTray() {
	const page = openPage(HTML);
	const { document, send } = page;
	const find = (selector: string) => document.querySelector<HTMLElement>(selector)!;
	const tray = find("[data-tray]");
	const card = find(".border-glow-card");
	const mark = find("[data-mark]");
	const links = [...document.querySelectorAll<HTMLElement>("[data-stop]")];
	const isTucked = () => "tucked" in tray.dataset;

	Object.defineProperty(tray, "offsetWidth", { get: () => (isTucked() ? 200 : 400) });
	Object.defineProperty(tray, "offsetHeight", { get: () => 40 });
	tray.getBoundingClientRect = () => (isTucked() ? box(100, 200) : box(0, 400));
	for (const [i, link] of links.entries()) {
		// Always by the keyboard: a press gives no ring to show.
		link.matches = (() => true) as unknown as typeof link.matches;
		link.getBoundingClientRect = () => box(middleOf(i) - 40, 80);
		Object.defineProperty(link, "offsetWidth", { value: 80 });
	}

	/** Only while it is on the way do its parts have transitions (masthead.css). */
	const flight = transition(
		() => (tray.dataset.flight === "held" ? "" : String(isTucked())),
		() => {
			send(card, "transitionend", { propertyName: "scale" });
		},
	);
	card.getAnimations = () => (flight.isRunning() ? [{} as Animation] : []);
	const landing = transition(
		() => mark.style.translate,
		() => {
			send(mark, "transitionend", { propertyName: "translate" });
		},
	);
	mark.getAnimations = () => (landing.isRunning() ? [{} as Animation] : []);

	const opened: string[] = [];
	for (const link of links) {
		link.addEventListener("click", () => {
			opened.push(link.textContent);
		});
	}
	const app = {
		...page,
		tray,
		mark,
		links,
		opened,
		flight,
		landing,
		isTucked,
		isOver: false,
		isFocused: false,
		y: 0,
		/** The key that is held down, if any, where the pointer is, and what points. */
		pressed: -1,
		at: 0,
		by: "mouse" as "mouse" | "touch",
		hasCapture: false,
		/** What the last action was, where the page was before it, and the pages it opened. */
		last: { op: "wait", part: 0 } as Act,
		from: 0,
		news: [] as string[],
		/** Whether the key that was slid stays where it is, because its page comes. */
		isLeaving: false,
	};
	tray.setPointerCapture = () => {
		app.hasCapture = true;
	};
	setupTray(tray);
	setupSlide(tray, null);
	return app;
}

type Tray = ReturnType<typeof openTray>;

function carryOut(app: Tray, a: Act) {
	const { window, document, tray, links, send } = app;
	const pointer = (more: object = {}) => ({
		pointerType: app.by,
		isPrimary: true,
		button: 0,
		clientX: app.at,
		clientY: 20,
		...more,
	});
	const letGo = (type: string) => {
		const link = links[app.pressed];
		app.pressed = -1;
		send(link, type, pointer());
		if (type === "pointerup") {
			// The browser's own click, on the key that was pressed.
			send(app.hasCapture ? tray : link, "click");
			app.hasCapture = false;
		}
	};
	switch (a.op) {
		case "scroll": {
			app.y = a.to;
			Object.defineProperty(window, "scrollY", { value: a.to, configurable: true });
			send(window, "scroll");
			break;
		}
		case "point": {
			app.isOver = a.isOver;
			send(tray, a.isOver ? "pointerenter" : "pointerleave", { pointerType: "mouse" });
			break;
		}
		case "focus": {
			app.isFocused = a.isIn;
			send(links[0], a.isIn ? "focusin" : "focusout", { relatedTarget: null });
			break;
		}
		case "press": {
			Object.assign(app, { pressed: a.key, at: middleOf(a.key), by: a.by });
			send(links[a.key], "pointerdown", pointer());
			break;
		}
		case "move": {
			app.at = a.to;
			send(links[app.pressed], "pointermove", pointer({ clientY: a.isFar ? 300 : 20 }));
			break;
		}
		case "release": {
			letGo("pointerup");
			break;
		}
		case "cancel": {
			letGo("pointercancel");
			break;
		}
		case "escape": {
			send(document, "keydown", { key: "Escape" });
			break;
		}
		case "leave": {
			send(window, "pageswap");
			break;
		}
		case "wait": {
			app.flight.run(a.part);
			app.landing.run(a.part);
			break;
		}
		// no default
	}
}

const tray = host<Tray, Act, null>({
	open: openTray,
	clock: "virtual",
	act: async (app, action, { clock }) => {
		const before = app.opened.length;
		Object.assign(app, { last: action, from: app.y });
		carryOut(app, action);
		app.news = app.opened.slice(before);
		app.isLeaving = app.tray.dataset.slide !== "held" && (app.isLeaving || app.news.length > 0);
		await clock?.advanceMs(action.op === "wait" ? action.part * 300 : 1);
		return null;
	},
	observe: ({ tray: { dataset }, mark, opened }) => ({
		tray: Object.entries(dataset),
		mark: mark.getAttribute("style"),
		opened: [...opened],
	}),
	close: (app) => {
		app.close();
	},
});

export default test<Act, undefined, { tray: typeof tray }>({
	id: "tray",
	description: "The masthead's tray: drawn in, opened, and a key slid along it",
	maxSteps: 25,
	hosts: { tray },
	choices: ({ apps: { tray: app } }): Choice<Act>[] => [
		...[0, 150, 170, 200, 400, 800].map((to) => choice<Act>({ op: "scroll", to })),
		choice<Act>({ op: "point", isOver: !app.isOver }),
		choice<Act>({ op: "focus", isIn: !app.isFocused }),
		choice<Act>({ op: "leave" }),
		choice<Act>({ op: "wait", part: 0.5 }, 3),
		choice<Act>({ op: "wait", part: TRANSITION }, 2),
		...(app.pressed === -1
			? [0, 1, 3].flatMap((key) =>
					(["mouse", "touch"] as const).map((by) => choice<Act>({ op: "press", key, by })),
				)
			: [
					...[0, 120, 260, 900].map((to) => choice<Act>({ op: "move", to }, 2)),
					choice<Act>({ op: "move", to: 260, isFar: true }),
					choice<Act>({ op: "release" }, 3),
					choice<Act>({ op: "cancel" }),
					choice<Act>({ op: "escape" }),
				]),
	],
	act: (w, action) => {
		w.hosts.tray.send(action);
	},
	check: ({ apps: { tray: app } }) => {
		const { dataset } = app.tray;
		if (app.isTucked()) {
			assert(app.y >= 160, "open-at-the-top", `drawn in at ${app.y}`);
			assert(!app.isOver, "open-under-the-pointer");
			assert(!app.isFocused, "open-with-the-focus");
		}
		assert(dataset.flight !== "held", "never-left-held");
		assert(!dataset.flight || app.flight.isRunning(), "every-flight-lands");
		const { last } = app;
		if (
			last.op === "scroll" &&
			!app.isOver &&
			!app.isFocused &&
			Math.abs(last.to - app.from) > 24
		) {
			expect(app.isTucked(), "a-long-scroll-is-enough").toEqual(
				last.to > app.from && last.to >= 160,
			);
		}
		assert(app.news.length <= 1, "one-page-at-a-time", app.news.join(", "));
		assert(last.op === "release" || app.news.length === 0, "only-letting-go-opens");
		if (app.pressed === -1 && !app.isLeaving && !app.landing.isRunning()) {
			assert(!dataset.slide, "the-key-goes-back", dataset.slide);
		}
		expect(
			/NaN|Infinity/u.test(app.mark.getAttribute("style") ?? ""),
			"the-mark-is-somewhere",
		).toEqual(false);
	},
});
