import { Mesh, Program, Renderer, Texture, Triangle } from "ogl";

import { elapsed } from "../../../scripts/clock";
import { onTheme } from "../../../scripts/on-theme";
import { parseColor } from "../../wall/rig";
import { fragment, vertex } from "./shader";

/** The metal, and what it stands in. */
const METALS = {
	/** Bare aluminium by a window. */
	light: { metal: 0.42, shine: 0.5, studio: [1.1, 0.8, 0.9, 0.62], lamp: 0.3, exposure: 1.12 },
	/** The same, anodised black, at night. */
	dark: { metal: 0.009, shine: 0.045, studio: [3.4, 1.9, 4.6, 0.24], lamp: 0.9, exposure: 1 },
};

/** From where to where the scale and the grip go, in heights of the ring (Thoughts.tsx: 7rem). */
const PARTS = [1.375 / 7, 4.25 / 7, 4.5 / 7, 0.992];
/** Marks from one date to the next (Thoughts.tsx). */
const MARKS = 12;
/** How high the lamp hangs over the ring, in px. */
const LAMP = 90;
/** The lamp's way to the pointer, per second. */
const RATE = 9;

/** The dates as they lie on the rim, drawn with the page's own letters. */
async function engrave(stops: HTMLElement[], step: number, height: number, dpr: number) {
	const pad = document.createElement("canvas");
	pad.width = Math.ceil(stops.length * step * dpr);
	pad.height = Math.ceil(height * dpr);
	const pen = pad.getContext("2d");
	const { fontWeight, fontSize, fontFamily, letterSpacing } = getComputedStyle(stops[0]);
	const font = `${fontWeight} ${fontSize} ${fontFamily}`;
	// It fails when any of them does, and one that stands in for another is often not there.
	await Promise.allSettled([
		document.fonts.load(font, stops.map((stop) => stop.textContent).join("")),
	]);
	await document.fonts.ready;
	if (pen) {
		pen.scale(dpr, dpr);
		pen.font = font;
		pen.letterSpacing = letterSpacing;
		pen.textAlign = "center";
		pen.textBaseline = "middle";
		pen.fillStyle = "white";
		for (const [i, { textContent }] of stops.entries()) {
			pen.fillText(textContent, (i + 0.5) * step, height / 2);
		}
	}
	return pad;
}

/**
 * The ring under the thoughts as a piece of metal. The page still has the marks, the dates and the
 * scroller that turns it; this only draws what they look like, from where the scroller is. Nothing
 * is drawn unless it turns or the light moves.
 */
export async function light(
	view: HTMLElement,
	canvas: HTMLCanvasElement,
	gone: AbortSignal,
): Promise<void> {
	const barrel = view.querySelector<HTMLElement>("[data-barrel]");
	const slider = view.querySelector<HTMLElement>('[role="slider"]');
	const stops = [...view.querySelectorAll<HTMLElement>("[data-stop-at]")];
	const [first] = stops;
	const day = first.querySelector("time");
	if (!barrel || !slider || !day) {
		return;
	}
	const last = stops.length - 1;
	const dpr = Math.min(2, globalThis.devicePixelRatio || 1);
	const renderer = new Renderer({ canvas, alpha: true, premultipliedAlpha: true, dpr });
	const { gl } = renderer;
	const dates = new Texture(gl, { minFilter: gl.LINEAR_MIPMAP_LINEAR, flipY: false });
	const uniforms = {
		uSize: { value: [1, 1] },
		uScale: { value: dpr },
		uTurned: { value: 0 },
		uMark: { value: 1 },
		uLast: { value: last * MARKS },
		uParts: { value: [0, 0, 0, 0] },
		uDates: { value: dates },
		uDatesAt: { value: [0, 1, 0, 1] },
		uInk: { value: [0, 0, 0] },
		uAccent: { value: [0, 0, 0] },
		uLamp: { value: [0, 0, LAMP, 0] },
		uMetal: { value: [0, 0, 0] },
		uShine: { value: 0 },
		uStudio: { value: [0, 0, 0, 0] },
		uExposure: { value: 1 },
	};
	const mesh = new Mesh(gl, {
		geometry: new Triangle(gl),
		program: new Program(gl, { vertex, fragment, uniforms, depthTest: false, depthWrite: false }),
	});

	let frame = 0;
	let before = 0;
	let isSeen = true;
	/** Where the light is and where it goes, from the middle of the ring. */
	const lamp = { x: 0, goal: 0 };

	const draw = () => {
		uniforms.uTurned.value = view.scrollLeft;
		uniforms.uLamp.value[0] = lamp.x;
		renderer.render({ scene: mesh });
	};
	const tick = (now: number) => {
		const passed = elapsed(before, now);
		before = now;
		lamp.x += (lamp.goal - lamp.x) * (1 - Math.exp(-RATE * passed));
		draw();
		frame = Math.abs(lamp.goal - lamp.x) > 0.3 ? requestAnimationFrame(tick) : 0;
	};
	const wake = () => {
		if (frame === 0 && isSeen) {
			before = performance.now();
			frame = requestAnimationFrame(tick);
		}
	};

	const paint = () => {
		const ink = parseColor(getComputedStyle(view).color);
		const theme = METALS[ink[1] > 0.2 ? "dark" : "light"];
		uniforms.uInk.value = ink;
		uniforms.uAccent.value = parseColor(getComputedStyle(slider, "::before").backgroundColor);
		uniforms.uMetal.value = [theme.metal * 0.97, theme.metal, theme.metal * 1.08];
		uniforms.uShine.value = theme.shine;
		uniforms.uStudio.value = theme.studio;
		uniforms.uLamp.value[3] = theme.lamp;
		uniforms.uExposure.value = theme.exposure;
	};
	const measure = async () => {
		const { width, height, top } = barrel.getBoundingClientRect();
		const text = day.getBoundingClientRect();
		const step = first.offsetWidth;
		dates.image = await engrave(stops, step, text.height, dpr * 1.5);
		dates.needsUpdate = true;
		renderer.setSize(width, height);
		uniforms.uSize.value = [width, height];
		uniforms.uMark.value = step / MARKS;
		uniforms.uParts.value = PARTS.map((part) => part * height);
		uniforms.uDatesAt.value = [-step / 2, stops.length * step, text.top - top, text.height];
		uniforms.uLamp.value[1] = PARTS[0] * height;
	};

	paint();
	await measure();
	draw();
	view.dataset.live = "";

	view.addEventListener("scroll", wake, { passive: true });
	view.addEventListener("pointermove", (event) => {
		if (event.pointerType === "mouse") {
			const box = view.getBoundingClientRect();
			lamp.goal = event.clientX - box.left - box.width / 2;
			wake();
		}
	});
	view.addEventListener("pointerleave", () => {
		lamp.goal = 0;
		wake();
	});
	// While another page is shown it has neither colours nor a size; it gets both when it is back.
	onTheme(() => {
		if (barrel.clientWidth > 0) {
			paint();
			wake();
		}
	}, gone);
	new ResizeObserver(() => {
		if (barrel.clientWidth > 0) {
			paint();
			void measure().then(wake);
		}
	}).observe(barrel);
	new IntersectionObserver(([entry]) => {
		isSeen = entry.isIntersecting;
		wake();
	}).observe(canvas);
	canvas.addEventListener("webglcontextlost", () => {
		isSeen = false;
		cancelAnimationFrame(frame);
		delete view.dataset.live;
		canvas.remove();
	});
}
