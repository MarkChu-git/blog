/**
 * The cat on the home page is a toy: pick it up, throw it, and a spring brings it back to its place
 * at the end of the name. A plain click makes it hop. Skipped for people who prefer reduced
 * motion.
 */

import { onPage, still } from "../../scripts/page";

const STIFFNESS = 170;
const DAMPING = 13;
/** Above this many px of travel a press is a drag, not a click. */
const SLOP = 4;

function hop(cat: HTMLElement) {
	cat.firstElementChild?.animate(
		[
			{ transform: "none", easing: "cubic-bezier(0.3, 0, 0.3, 1)" },
			{ transform: "scale(1.1, 0.86)", offset: 0.18, easing: "cubic-bezier(0.2, 0.7, 0.3, 1)" },
			{ transform: "translateY(-46%) scale(0.96, 1.05)", offset: 0.48 },
			{ transform: "scale(1.07, 0.92)", offset: 0.78, easing: "ease-out" },
			{ transform: "none" },
		],
		{ duration: 620, easing: "cubic-bezier(0.5, 0, 0.7, 0.4)" },
	);
}

function setupToy(cat: HTMLElement) {
	let x = 0;
	let y = 0;
	let vx = 0;
	let vy = 0;
	let raf = 0;
	let held = false;
	let travelled = 0;
	let last = { x: 0, y: 0, t: 0 };

	const place = () => {
		const lean = Math.max(-28, Math.min(28, vx * 0.018));
		cat.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) rotate(${lean.toFixed(2)}deg)`;
	};

	const settle = (before: number) => {
		raf = requestAnimationFrame((now) => {
			// Two half steps, and never a long one: a throttled tab must not make the spring explode.
			const dt = Math.min(0.032, Math.max(0, now - before) / 1000) / 2;
			for (let i = 0; i < 2; i++) {
				vx += (-STIFFNESS * x - DAMPING * vx) * dt;
				vy += (-STIFFNESS * y - DAMPING * vy) * dt;
				x += vx * dt;
				y += vy * dt;
			}
			if (Math.hypot(x, y) < 0.3 && Math.hypot(vx, vy) < 4) {
				x = 0;
				y = 0;
				vx = 0;
				vy = 0;
				cat.style.transform = "";
				delete cat.dataset.loose;
				return;
			}
			place();
			settle(now);
		});
	};

	cat.addEventListener("pointerdown", (event) => {
		if (event.button !== 0 || still.matches) {
			return;
		}
		event.preventDefault();
		cancelAnimationFrame(raf);
		cat.setPointerCapture(event.pointerId);
		held = true;
		travelled = 0;
		vx = 0;
		vy = 0;
		last = { x: event.clientX, y: event.clientY, t: event.timeStamp };
		cat.dataset.held = "";
		cat.dataset.loose = "";
	});
	cat.addEventListener("pointermove", (event) => {
		if (!held) {
			return;
		}
		const dx = event.clientX - last.x;
		const dy = event.clientY - last.y;
		const dt = Math.max(1, event.timeStamp - last.t) / 1000;
		travelled += Math.hypot(dx, dy);
		x += dx;
		y += dy;
		// Smoothed, so the throw follows the gesture and not its last jittery pixel.
		vx = vx * 0.6 + (dx / dt) * 0.4;
		vy = vy * 0.6 + (dy / dt) * 0.4;
		last = { x: event.clientX, y: event.clientY, t: event.timeStamp };
		place();
	});
	const release = (event: PointerEvent) => {
		if (!held) {
			return;
		}
		held = false;
		delete cat.dataset.held;
		// Held still before letting go: it drops, it is not thrown.
		if (event.timeStamp - last.t > 80) {
			vx = 0;
			vy = 0;
		}
		if (travelled < SLOP) {
			hop(cat);
		}
		settle(performance.now());
	};
	cat.addEventListener("pointerup", release);
	cat.addEventListener("pointercancel", release);
}

onPage((page) => {
	for (const cat of page.querySelectorAll<HTMLElement>("[data-cat-toy]")) {
		setupToy(cat);
	}
});
