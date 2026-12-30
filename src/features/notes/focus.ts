/**
 * The ring under the thoughts (src/features/notes/Thoughts.tsx) turns by itself under a finger or a
 * trackpad: it is a scroller. This adds what a scroller lacks: taking hold of it with a mouse,
 * pressing a date, the keys of a slider, and saying which thought is in focus. Fetched when it is
 * about to be seen (motion.ts).
 */
import { still } from "../../scripts/page";
import { lightRing } from "./ring/light";

/** Elsewhere the words follow `--p`, how many thoughts the ring has been turned by. */
const follows = CSS.supports("animation-timeline: scroll()");

/** How far a thrown ring runs on, in milliseconds of its speed when let go. */
const RUN = 220;
/** Less than this and it was a click. */
const SLACK = 4;

export function setupFocus(view: HTMLElement) {
	const ring = view.querySelector<HTMLElement>("[data-ring]");
	const slider = view.querySelector<HTMLElement>('[role="slider"]');
	const stops = [...view.querySelectorAll<HTMLElement>("[data-stop-at]")];
	const texts = [...view.querySelectorAll<HTMLElement>("[data-thought]")];
	if (!ring || !slider) {
		return;
	}
	const last = stops.length - 1;
	const step = () => (view.scrollWidth - view.clientWidth) / last;
	const within = (i: number) => Math.min(Math.max(i, 0), last);
	const nearest = (left: number) => within(Math.round(left / step()));

	let now = 0;
	/** Where it is on its way to, if it was sent: a key pressed three times goes three thoughts on. */
	let goal: number | null = null;
	const go = (i: number) => {
		const isResting = goal === null && !Object.hasOwn(view.dataset, "loose");
		goal = within(i);
		if (isResting && goal === nearest(view.scrollLeft)) {
			goal = null; // there already
			return;
		}
		view.scrollTo({ left: goal * step(), behavior: still.matches ? "auto" : "smooth" });
	};

	const say = () => {
		if (!follows) {
			view.style.setProperty("--p", (view.scrollLeft / step()).toFixed(3));
		}
		const i = nearest(view.scrollLeft);
		// What is in it from another site may come now (notes.css).
		texts[i]?.toggleAttribute("data-seen", true);
		if (i !== now) {
			now = i;
			slider.setAttribute("aria-valuenow", String(i + 1));
			slider.setAttribute(
				"aria-valuetext",
				[
					stops[i]?.textContent,
					texts[i]?.querySelector("img")?.alt,
					texts[i]?.textContent.replaceAll(/\s+/gu, " ").trim(),
				]
					.filter(Boolean)
					.join(": "),
			);
		}
	};
	view.addEventListener("scroll", say, { passive: true });
	say();

	let settling = 0;
	/** Snapping is off while it is held and until it has run out, or it would jump. */
	const rest = () => {
		clearTimeout(settling);
		if (!Object.hasOwn(ring.dataset, "held")) {
			delete view.dataset.loose;
			if (nearest(view.scrollLeft) === goal) {
				goal = null;
			}
		}
	};
	view.addEventListener("scrollend", rest);
	const taken = () => {
		goal = null;
	};
	view.addEventListener("wheel", taken, { passive: true });
	view.addEventListener("pointerdown", taken);

	slider.addEventListener("keydown", (e) => {
		const at = goal ?? nearest(view.scrollLeft);
		const to = {
			ArrowRight: at + 1,
			ArrowUp: at + 1,
			ArrowLeft: at - 1,
			ArrowDown: at - 1,
			Home: 0,
			End: last,
		}[e.key];
		if (to !== undefined && !e.metaKey && !e.ctrlKey && !e.altKey) {
			e.preventDefault();
			go(to);
		}
	});

	ring.addEventListener("click", (e) => {
		const stop = (e.target as Element).closest<HTMLElement>("[data-stop-at]");
		if (stop && !Object.hasOwn(ring.dataset, "thrown")) {
			go(stops.indexOf(stop));
		}
	});

	ring.addEventListener("pointerdown", (down) => {
		delete ring.dataset.thrown;
		if (down.pointerType !== "mouse" || down.button !== 0) {
			return;
		}
		down.preventDefault(); // or the dates would be selected
		clearTimeout(settling);
		const from = view.scrollLeft;
		let { clientX: x, timeStamp: time } = down;
		let speed = 0;
		view.scrollTo({ left: from, behavior: "instant" }); // caught while it was running

		const move = (e: PointerEvent) => {
			if (e.buttons === 0) {
				up(e); // let go beyond the edge, before the ring had hold of the pointer
				return;
			}
			const far = Math.abs(e.clientX - down.clientX) > SLACK;
			if (far && !Object.hasOwn(ring.dataset, "held")) {
				ring.setPointerCapture(down.pointerId);
				ring.dataset.held = "";
				view.dataset.loose = "";
			}
			if (Object.hasOwn(ring.dataset, "held")) {
				view.scrollLeft = from - (e.clientX - down.clientX);
			}
			speed = speed * 0.4 + ((x - e.clientX) / Math.max(e.timeStamp - time, 1)) * 0.6;
			({ clientX: x, timeStamp: time } = e);
		};
		const up = (e: PointerEvent) => {
			ring.removeEventListener("pointermove", move);
			ring.removeEventListener("pointerup", up);
			ring.removeEventListener("pointercancel", up);
			if (!Object.hasOwn(ring.dataset, "held")) {
				rest(); // only stopped on its way, or a click
				return;
			}
			delete ring.dataset.held;
			ring.dataset.thrown = ""; // the click that follows is not one
			// Held still before it was let go, it stays.
			const run = e.timeStamp - time > 80 ? 0 : speed * RUN;
			go(nearest(view.scrollLeft + run));
			settling = globalThis.setTimeout(rest, 900) as unknown as number;
		};
		ring.addEventListener("pointermove", move);
		ring.addEventListener("pointerup", up);
		ring.addEventListener("pointercancel", up);
	});
}

export function startFocus(view: HTMLElement, gone: AbortSignal): void {
	// From now on it is laid out (global.css, "Put off"): it would forget where it was turned to.
	view.dataset.near = "";
	setupFocus(view);
	lightRing(view, gone);
}
