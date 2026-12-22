import { litCanvas } from "./gpu";

/**
 * Lights the two things on the home page that are made of something. Both are complete without it
 * (CSS in global.css, "Keys" and "The ring"); where there is a graphics card, a rendered one with
 * real lights fades in over them. The renderer is only loaded there and then.
 */
const still = globalThis.matchMedia("(prefers-reduced-motion: reduce)");
const forced = globalThis.matchMedia("(forced-colors: active)");

/** The wall of keys, as soon as the page has nothing better to do. */
async function lightWall(face: HTMLElement) {
	const canvas = litCanvas("wall-canvas", false);
	if (canvas) {
		const { light } = await import("./wall/scene");
		face.insertBefore(canvas, null);
		light(face, canvas, still.matches);
	}
}

/** The ring under the thoughts, when somebody comes near it. */
async function lightRing(view: HTMLElement, barrel: HTMLElement) {
	const canvas = litCanvas("ring-canvas", true);
	if (canvas) {
		const { light } = await import("./ring/scene");
		barrel.insertBefore(canvas, null);
		await light(view, canvas);
	}
}

const face = document.querySelector<HTMLElement>(".wall-face");
if (face && !forced.matches) {
	const start = () => {
		void lightWall(face);
	};
	if ("requestIdleCallback" in globalThis) {
		requestIdleCallback(start, { timeout: 1500 });
	} else {
		setTimeout(start, 300);
	}
}

const view = document.querySelector<HTMLElement>("[data-focus]");
const barrel = view?.querySelector<HTMLElement>("[data-barrel]");
if (view && barrel && !forced.matches) {
	const near = new IntersectionObserver(
		(entries) => {
			if (entries.some((entry) => entry.isIntersecting)) {
				near.disconnect();
				void lightRing(view, barrel);
			}
		},
		{ rootMargin: "600px" },
	);
	near.observe(view);
}
