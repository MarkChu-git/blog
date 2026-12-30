import { Mesh, Program, Renderer, Triangle } from "ogl";

import { elapsed } from "../../../scripts/clock";
import { fragment, vertex } from "./shader";

/** Where the lamp hangs when nobody is there, in sizes of the picture. */
const REST = { x: 0.26, y: -0.08 };
/** The lamp's way to where it goes, per second. */
const RATE = 7;
const STILL = 0.002;

interface Face {
	pad: HTMLCanvasElement;
	pen: CanvasRenderingContext2D;
	width: number;
	height: number;
	radius: number;
	isSeen: boolean;
	at: { x: number; y: number };
	goal: { x: number; y: number };
}

/**
 * Pictures printed on keycaps. One renderer draws the light for all of them, each onto a pad of its
 * own that lies on the picture. The lamp follows the mouse; where there is none it stays with the
 * reader while the page goes by, so the light slides over the picture. Nothing is drawn unless the
 * lamp moves.
 */
export function light(covers: HTMLElement[], canvas: HTMLCanvasElement, calm: boolean): void {
	const dpr = Math.min(2, globalThis.devicePixelRatio || 1);
	const renderer = new Renderer({ canvas, alpha: true, premultipliedAlpha: true, dpr });
	const { gl } = renderer;
	const uniforms = {
		uSize: { value: [1, 1] },
		uScale: { value: dpr },
		uRadius: { value: 0 },
		uLamp: { value: [REST.x, REST.y] },
	};
	const mesh = new Mesh(gl, {
		geometry: new Triangle(gl),
		program: new Program(gl, { vertex, fragment, uniforms, depthTest: false, depthWrite: false }),
	});
	const slides = !calm && globalThis.matchMedia("(hover: none)").matches;
	const faces = new Map<Element, Face>();

	const draw = ({ pad, pen, width, height, radius, at }: Face) => {
		if (canvas.width !== pad.width || canvas.height !== pad.height) {
			renderer.setSize(width, height);
		}
		uniforms.uSize.value = [width, height];
		uniforms.uRadius.value = radius;
		uniforms.uLamp.value = [at.x, at.y];
		renderer.render({ scene: mesh });
		pen.clearRect(0, 0, pad.width, pad.height);
		pen.drawImage(canvas, 0, 0);
	};

	let frame = 0;
	let before = 0;
	const tick = (now: number) => {
		const part = 1 - Math.exp(-RATE * elapsed(before, now));
		before = now;
		frame = 0;
		for (const face of faces.values()) {
			const { at, goal } = face;
			if (face.isSeen && Math.abs(goal.x - at.x) + Math.abs(goal.y - at.y) > STILL) {
				at.x += (goal.x - at.x) * part;
				at.y += (goal.y - at.y) * part;
				draw(face);
				frame ||= requestAnimationFrame(tick);
			}
		}
	};
	const wake = () => {
		if (frame === 0) {
			before = performance.now();
			frame = requestAnimationFrame(tick);
		}
	};

	const slide = () => {
		for (const [cover, face] of faces) {
			if (face.isSeen) {
				const { top, height } = cover.getBoundingClientRect();
				// 0 as it comes in from below, 1 as it goes out at the top.
				const gone = 1 - (top + height) / (innerHeight + height);
				face.goal = { x: 1.25 - gone * 1.5, y: REST.y };
			}
		}
		wake();
	};

	const measured = new ResizeObserver((entries) => {
		for (const { target } of entries) {
			const face = faces.get(target);
			const { offsetWidth: width, offsetHeight: height } = target as HTMLElement;
			if (face && width > 0) {
				Object.assign(face, { width, height });
				face.radius = Number(getComputedStyle(target).borderTopLeftRadius.slice(0, -2));
				face.pad.width = Math.floor(width * dpr);
				face.pad.height = Math.floor(height * dpr);
				draw(face);
			}
		}
	});
	const watched = new IntersectionObserver((entries) => {
		for (const { target, isIntersecting } of entries) {
			const face = faces.get(target);
			if (face) {
				face.isSeen = isIntersecting;
			}
		}
		if (slides) {
			slide();
		}
	});

	for (const cover of covers) {
		const pad = document.createElement("canvas");
		const pen = pad.getContext("2d");
		if (!pen) {
			continue;
		}
		pad.className = "keycap-light";
		const face: Face = {
			pad,
			pen,
			width: 0,
			height: 0,
			radius: 0,
			isSeen: false,
			at: { ...REST },
			goal: { ...REST },
		};
		faces.set(cover, face);
		cover.insertBefore(pad, null);
		cover.dataset.live = "";
		measured.observe(cover);
		watched.observe(cover);
		if (calm || slides) {
			continue;
		}
		// Anywhere on its card, the light is under the pointer.
		const area = cover.closest<HTMLElement>("[data-series-card]") ?? cover;
		area.addEventListener("pointermove", ({ clientX, clientY }) => {
			const box = cover.getBoundingClientRect();
			face.goal = { x: (clientX - box.left) / box.width, y: (clientY - box.top) / box.height };
			wake();
		});
		area.addEventListener("pointerleave", () => {
			face.goal = { ...REST };
			wake();
		});
	}
	if (slides) {
		document.addEventListener("scroll", slide, { passive: true });
	}
	canvas.addEventListener("webglcontextlost", () => {
		cancelAnimationFrame(frame);
		document.removeEventListener("scroll", slide);
		measured.disconnect();
		watched.disconnect();
		for (const [cover, { pad }] of faces) {
			delete (cover as HTMLElement).dataset.live;
			pad.remove();
		}
		faces.clear();
	});
}
