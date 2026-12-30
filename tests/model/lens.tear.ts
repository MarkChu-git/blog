import { assert, choice, expect, host, test, type Choice } from "@anomaly/tear/mbt";

import { openPage } from "./page";

/**
 * The ring under the notes on the home page (src/features/notes/focus.ts), the real script over a
 * scroller that is told where it is: turned by a finger, thrown with a mouse, sent by the keys or a
 * date, each while another is still going on. It has to come to rest on a note, let go of
 * everything, and say which note that is.
 */
type Act =
	| { op: "key"; key: "ArrowRight" | "ArrowLeft" | "Home" | "End" }
	| { op: "date"; i: number }
	| { op: "finger"; to: number }
	| { op: "hold" }
	| { op: "drag"; to: number }
	| { op: "release"; isStill: boolean }
	/** Let go beyond the edge of the ring, which hears nothing of it; then the mouse comes back. */
	| { op: "slip" }
	| { op: "wait"; ms: number };

const NOTES = 5;
const STEP = 100;
const LAST = NOTES - 1;
const LENGTH = LAST * STEP;

const HTML = `<div data-focus>${"<p data-thought>A note</p>".repeat(NOTES)}<div data-ring>${"<span data-stop-at>A day</span>".repeat(NOTES)}</div><i role="slider" aria-valuenow="1"></i></div>`;

const within = (x: number, most: number) => Math.min(Math.max(x, 0), most);

openPage("");
const { setupFocus } = await import("../../src/features/notes/focus");

function openLens() {
	const page = openPage(HTML);
	const { document, send } = page;
	const [view, ring, slider] = ["[data-focus]", "[data-ring]", '[role="slider"]'].map((selector) =>
		document.querySelector<HTMLElement>(selector)!,
	);
	const stops = [...document.querySelectorAll<HTMLElement>("[data-stop-at]")];
	const app = {
		...page,
		view,
		ring,
		slider,
		stops,
		left: 0,
		/** Where a smooth scroll is going. */
		goal: null as number | null,
		isHeld: false,
		captured: 0,
		mouse: 0,
		time: 0,
		/** The note the keys and dates have asked for, unless a hand has turned the ring since. */
		asked: null as number | null,
		/** How long nobody has touched it. */
		quiet: 0,
	};
	const place = (left: number) => {
		const to = within(left, LENGTH);
		if (to !== app.left) {
			app.left = to;
			send(view, "scroll");
		}
	};
	Object.defineProperties(view, {
		scrollWidth: { value: LENGTH + 300 },
		clientWidth: { value: 300 },
		scrollLeft: {
			get: () => app.left,
			set: (left: number) => {
				app.goal = null;
				place(left);
			},
		},
		scrollTo: {
			value: ({ left, behavior }: { left: number; behavior: string }) => {
				app.goal = behavior === "smooth" && left !== app.left ? within(left, LENGTH) : null;
				if (behavior !== "smooth") {
					place(left);
				}
			},
		},
	});
	ring.setPointerCapture = (id) => {
		app.captured = id;
	};
	setupFocus(view);
	return {
		...app,
		app,
		place,
		/** The browser's part: a smooth scroll goes on, and what has stopped between two notes snaps. */
		run: (part: number) => {
			if (app.goal === null && !app.isHeld && !("loose" in view.dataset) && app.left % STEP) {
				app.goal = Math.round(app.left / STEP) * STEP;
			}
			if (app.goal !== null) {
				const { goal } = app;
				place(part === 1 ? goal : app.left + (goal - app.left) * part);
				if (app.left === goal) {
					app.goal = null;
					send(view, "scrollend");
				}
			}
		},
	};
}

type Lens = ReturnType<typeof openLens>;

function carryOut({ app, place, run, view, ring, slider, stops, send }: Lens, a: Act) {
	const mouse = (target: EventTarget, type: string) =>
		send(target, type, {
			pointerType: "mouse",
			button: 0,
			buttons: app.isHeld ? 1 : 0,
			clientX: app.mouse,
			timeStamp: app.time,
		});
	app.quiet = 0;
	switch (a.op) {
		case "key": {
			const from =
				app.asked ?? (app.goal === null && app.left % STEP === 0 ? app.left / STEP : null);
			const to = { ArrowRight: 1, ArrowLeft: -1, Home: -LAST, End: LAST }[a.key];
			app.asked = from === null && Math.abs(to) === 1 ? null : within((from ?? 0) + to, LAST);
			send(slider, "keydown", { key: a.key });
			break;
		}
		case "date": {
			app.asked = a.i;
			mouse(stops[a.i], "pointerdown");
			mouse(ring, "pointerup");
			mouse(stops[a.i], "click");
			break;
		}
		case "finger": {
			app.asked = null;
			send(view, "pointerdown", { pointerType: "touch" });
			app.goal = null;
			place(a.to);
			break;
		}
		case "hold": {
			Object.assign(app, { asked: null, isHeld: true, mouse: 0 });
			mouse(ring, "pointerdown");
			break;
		}
		case "drag": {
			app.time += 16;
			app.mouse = a.to;
			mouse(ring, "pointermove");
			break;
		}
		case "release": {
			app.time += a.isStill ? 200 : 16;
			app.isHeld = false;
			mouse(ring, "pointerup");
			mouse(ring, "click");
			break;
		}
		case "slip": {
			app.isHeld = false;
			app.mouse = 90;
			mouse(ring, "pointermove");
			break;
		}
		case "wait": {
			run(a.ms < 300 ? 0.5 : 1);
			app.quiet = a.ms;
			break;
		}
		// no default
	}
}

const lens = host<Lens, Act, null>({
	open: openLens,
	clock: "virtual",
	act: async (app, action, { clock }) => {
		carryOut(app, action);
		await clock?.advanceMs(action.op === "wait" ? action.ms : 1);
		if (action.op === "wait") {
			// It may have become loose no longer: then the browser snaps.
			app.run(1);
		}
		return null;
	},
	observe: ({ app, view, ring, slider }) => ({
		left: app.left,
		asked: app.asked,
		view: Object.entries(view.dataset),
		ring: Object.entries(ring.dataset),
		now: slider.getAttribute("aria-valuenow"),
	}),
	close: (app) => {
		app.close();
	},
});

export default test<Act, undefined, { lens: typeof lens }>({
	id: "lens",
	description: "The ring under the notes: turned, thrown and sent",
	maxSteps: 20,
	hosts: { lens },
	choices: ({
		apps: {
			lens: { app, ring },
		},
	}): Choice<Act>[] =>
		app.isHeld
			? [
					...[-900, -130, -60, -3, 40, 220].map((to) => choice<Act>({ op: "drag", to })),
					choice<Act>({ op: "release", isStill: false }, 2),
					choice<Act>({ op: "release", isStill: true }),
					...("held" in ring.dataset ? [] : [choice<Act>({ op: "slip" })]),
				]
			: [
					choice<Act>({ op: "key", key: "ArrowRight" }, 3),
					choice<Act>({ op: "key", key: "ArrowLeft" }),
					choice<Act>({ op: "key", key: "Home" }),
					choice<Act>({ op: "key", key: "End" }),
					choice<Act>({ op: "date", i: 0 }),
					choice<Act>({ op: "date", i: 3 }),
					choice<Act>({ op: "finger", to: 130 }),
					choice<Act>({ op: "finger", to: 260 }),
					choice<Act>({ op: "hold" }, 2),
					choice<Act>({ op: "wait", ms: 100 }, 2),
					choice<Act>({ op: "wait", ms: 1000 }, 3),
				],
	act: (w, action) => {
		w.hosts.lens.send(action);
	},
	check: ({
		apps: {
			lens: { app, view, ring, slider },
		},
	}) => {
		expect(Number(slider.getAttribute("aria-valuenow")), "says-which-note-it-is").toEqual(
			Math.round(app.left / STEP) + 1,
		);
		if (!app.isHeld) {
			assert(!("held" in ring.dataset), "lets-go");
		}
		if (app.quiet >= 1000) {
			expect(app.left % STEP, "rests-on-a-note").toEqual(0);
			assert(!("loose" in view.dataset), "snaps-again");
			if (app.asked !== null) {
				expect(app.left / STEP, "goes-where-it-was-sent").toEqual(app.asked);
			}
		}
	},
});
