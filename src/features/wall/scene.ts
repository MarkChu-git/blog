import { Renderer } from "ogl";

import { elapsed } from "../../scripts/clock";
import { onTheme } from "../../scripts/on-theme";
import { holdStill } from "./hold";
import { WALL, type Block } from "./keys";
import { EYE, SEAM, wallMesh, type MeshKey } from "./mesh";
import { parseColor, RIGS, TONES } from "./rig";
import { advance, isStill, pressure, push, WAVE, type Spring, type Wave } from "./springs";

interface Key {
	/** Centre and half size, in cells. */
	x: number;
	y: number;
	halfW: number;
	halfH: number;
	spring: Spring;
}

interface Point {
	x: number;
	y: number;
}

/** Heights of the lamp and of the cat over the wall. */
const LAMP_NEAR = 1.35;
const LAMP_REST = 2.6;
const LAMP_HIGH = 3.2;
const CAT_REST = 0.16;
const CAT_HELD = 1.1;
/** Pixels per CSS px: once everything is still, and at most while it moves, when nobody can tell. */
const SHARP = Math.min(2, globalThis.devicePixelRatio || 1);
const MOVING = 1.5;
/** How long nothing has moved, in ms, before the sharp picture is drawn. */
const SETTLED = 140;
/** Frames slower than this, in ms, ask for fewer pixels. */
const SLOW = 20;
const SLOW_FRAMES = 6;
const COARSEST = 0.6;

const follow = (from: number, to: number, rate: number, dt: number) =>
	from + (to - from) * (1 - Math.exp(-rate * dt));

const number = (el: HTMLElement, name: string) => Number(el.style.getPropertyValue(name));

function readKeys(face: HTMLElement): { key: Key; block: MeshKey; element: HTMLElement }[] {
	return [...face.querySelectorAll<HTMLElement>(".key")].map((element) => {
		const x = number(element, "--x");
		const y = number(element, "--y");
		const w = number(element, "--w");
		const h = number(element, "--h");
		const tone = TONES.findIndex((name) => element.classList.contains(`key--${name}`));
		return {
			element,
			block: { x, y, w, h, tone: Math.max(0, tone) },
			key: {
				x: x + w / 2,
				y: y + h / 2,
				halfW: (w - SEAM) / 2,
				halfH: (h - SEAM) / 2,
				spring: { at: 0, speed: 0 },
			},
		};
	});
}

/**
 * The wall as a lit scene. The keys in the page are measured and rebuilt as keycaps on a canvas
 * over them; the cat stays the picture it is and only casts a shadow. Nothing is drawn unless
 * something moves.
 */
export function light(
	face: HTMLElement,
	canvas: HTMLCanvasElement,
	calm: boolean,
	gone: AbortSignal,
): void {
	const read = readKeys(face);
	const keys = read.map(({ key }) => key);
	const seat = face.querySelector<HTMLElement>(".wall-seat");
	const cat = face.parentElement?.querySelector<HTMLElement>("[data-cat-toy]") ?? null;
	const swatches = TONES.map(
		(_, tone) => read.find(({ block }) => block.tone === tone)?.element ?? face,
	);
	if (!seat || keys.length === 0) {
		return;
	}

	/** The cat's place, in cells. */
	const place: Block = {
		x: number(seat, "--x"),
		y: number(seat, "--y"),
		w: number(seat, "--w"),
		h: number(seat, "--h"),
	};
	const renderer = new Renderer({ canvas, antialias: true, powerPreference: "low-power" });
	const { gl } = renderer;

	const { columns, rows } = WALL;
	const { mesh, uniforms, raise, update, lightWith } = wallMesh(
		gl,
		read.map(({ block }) => block),
		place,
	);

	let rig = RIGS.dark;
	const paint = () => {
		const materials = [...swatches, face].map((el) => parseColor(getComputedStyle(el).color));
		uniforms.uMaterial.value = materials;
		// The bed is pale in the light theme and nearly black in the dark one.
		rig = (materials.at(-1)?.[1] ?? 0) > 0.2 ? RIGS.light : RIGS.dark;
		lightWith(rig);
	};

	/** Where the wall is: size of a cell in px, and the px of its first cell from the canvas. */
	let cell = 1;
	let left = 0;
	let top = 0;
	let width = 1;
	let height = 1;
	const setSharpness = (dpr: number) => {
		renderer.dpr = dpr;
		renderer.setSize(width, height);
	};
	const measure = () => {
		const box = face.getBoundingClientRect();
		const empty = seat.getBoundingClientRect();
		// The seam is a length in px.
		const next = Number(getComputedStyle(seat).getPropertyValue("--gap").trim().slice(0, -2));
		cell = (empty.width + next) / place.w;
		left = empty.left - box.left - next / 2 - place.x * cell;
		top = empty.top - box.top - next / 2 - place.y * cell;
		({ width, height } = box);
		setSharpness(SHARP);
		uniforms.uView.value = [-left / cell, -top / cell, box.width / cell, box.height / cell];
	};
	const toCells = (clientX: number, clientY: number): Point => {
		const box = face.getBoundingClientRect();
		return { x: (clientX - box.left - left) / cell, y: (clientY - box.top - top) / cell };
	};

	const lamp = { x: 8, y: 1, z: LAMP_REST, power: 0 };
	const eye = { x: columns / 2, y: rows / 2 };
	let catHeight = CAT_REST;
	let pointer: Point | null = null;
	let waves: Wave[] = [];
	let visible = true;
	let frame = 0;
	let before = 0;
	let slow = 0;

	const strike = (x: number, y: number, strength: number) => {
		waves.push({ x, y, age: 0, strength });
	};

	/** Where the lamp hangs without a pointer. It does not follow the page: scrolling costs nothing. */
	const rest = (): Point => {
		const [viewX, , viewW] = uniforms.uView.value;
		return { x: viewX + viewW * 0.3, y: 1.2 };
	};

	const isCatBusy = () =>
		cat !== null &&
		(cat.dataset.loose !== undefined || cat.getAnimations({ subtree: true }).length > 0);

	const draw = () => {
		for (const [i, key] of keys.entries()) {
			raise(i, -key.spring.at);
		}
		update();
		if (cat?.firstElementChild) {
			const box = cat.firstElementChild.getBoundingClientRect();
			const at = toCells(box.left + box.width / 2, box.top + box.height / 2);
			uniforms.uCat.value = [at.x, at.y, (box.width / cell) * 0.46, catHeight];
		}
		uniforms.uLamp.value = [lamp.x, lamp.y, lamp.z, rig.lampSize];
		uniforms.uLampColor.value = rig.lampColor.map((c) => c * lamp.power);
		uniforms.uEye.value = [eye.x, eye.y, EYE];
		renderer.render({ scene: mesh });
	};

	/** Moves everything on by `dt` seconds. True while anything is still under way. */
	const step = (dt: number): boolean => {
		const busy = isCatBusy();
		// While the cat is up the lamp hangs higher and to its left, so its shadow falls beside it.
		const goal = pointer
			? { x: pointer.x - (busy ? 2.4 : 0), y: pointer.y - (busy ? 2.2 : 0) }
			: rest();
		const lampHeight = busy ? LAMP_HIGH : pointer ? LAMP_NEAR : LAMP_REST;
		const [viewX, viewY, viewW, viewH] = uniforms.uView.value;
		const middle = { x: viewX + viewW / 2, y: viewY + viewH / 2 };
		const lean = {
			x: middle.x + (goal.x - middle.x) * 0.35,
			y: middle.y + (goal.y - middle.y) * 0.5,
		};
		lamp.x = follow(lamp.x, goal.x, pointer ? 11 : 2.4, dt);
		lamp.y = follow(lamp.y, goal.y, pointer ? 11 : 2.4, dt);
		lamp.z = follow(lamp.z, lampHeight, 4, dt);
		lamp.power = follow(lamp.power, 1, 2, dt);
		eye.x = follow(eye.x, lean.x, 4, dt);
		eye.y = follow(eye.y, lean.y, 4, dt);

		catHeight = follow(catHeight, busy ? CAT_HELD : CAT_REST, 14, dt);

		for (const wave of waves) {
			wave.age += dt;
		}
		let moving = busy || waves.length > 0;
		for (const key of keys) {
			let target = 0;
			if (pointer) {
				const dx = Math.max(0, Math.abs(pointer.x - key.x) - key.halfW);
				const dy = Math.max(0, Math.abs(pointer.y - key.y) - key.halfH);
				target = pressure(Math.hypot(dx, dy));
			}
			for (const wave of waves) {
				key.spring.speed += push(wave, Math.hypot(wave.x - key.x, wave.y - key.y), dt);
			}
			advance(key.spring, target, dt);
			key.spring.at = Math.max(-0.12, Math.min(0.5, key.spring.at));
			moving ||= !isStill(key.spring, target);
		}
		waves = waves.filter((wave) => wave.age * WAVE < columns);
		return (
			moving ||
			Math.abs(lamp.x - goal.x) + Math.abs(lamp.y - goal.y) > 0.004 ||
			Math.abs(lamp.z - lampHeight) + Math.abs(1 - lamp.power) > 0.004 ||
			Math.abs(eye.x - lean.x) + Math.abs(eye.y - lean.y) > 0.004 ||
			Math.abs(catHeight - CAT_REST) > 0.004
		);
	};

	/** The most pixels this machine has kept up with. */
	let affordable = Math.min(MOVING, SHARP);
	let settling: ReturnType<typeof setTimeout> | undefined;
	const settle = () => {
		setSharpness(SHARP);
		draw();
	};

	let catWasBusy = false;
	const tick = (now: number) => {
		frame = 0;
		const passed = now - before;
		const seconds = elapsed(before, now);
		before = now;
		// A machine that cannot keep up gets fewer pixels, not fewer frames.
		slow = passed > SLOW && passed < 200 ? slow + 1 : 0;
		if (slow > SLOW_FRAMES && affordable > COARSEST) {
			affordable = Math.max(COARSEST, affordable * 0.75);
			slow = 0;
			setSharpness(affordable);
		}
		const busy = isCatBusy();
		if (catWasBusy && !busy) {
			strike(place.x + place.w / 2, place.y + place.h / 2, 2.6);
		}
		catWasBusy = busy;
		const again = step(seconds);
		draw();
		if (again && visible) {
			frame = requestAnimationFrame(tick);
		} else {
			settling = setTimeout(settle, SETTLED);
		}
	};
	const wake = () => {
		if (frame === 0 && visible && !calm) {
			clearTimeout(settling);
			if (renderer.dpr !== affordable) {
				setSharpness(affordable);
			}
			before = performance.now();
			frame = requestAnimationFrame(tick);
		}
	};

	paint();
	measure();
	if (calm) {
		Object.assign(lamp, rest(), { power: 1 });
	} else {
		Object.assign(lamp, rest());
	}
	draw();

	const repaint = () => {
		// While another page is shown it has neither colours nor a size; it gets both when it is back.
		if (face.clientWidth > 0) {
			paint();
			measure();
			draw();
			wake();
		}
	};
	onTheme(repaint, gone);
	new ResizeObserver(repaint).observe(face);
	canvas.addEventListener("webglcontextlost", () => {
		cancelAnimationFrame(frame);
		clearTimeout(settling);
		visible = false;
		delete face.dataset.live;
		canvas.remove();
	});

	face.dataset.live = "";
	if (calm) {
		return;
	}

	const area = face.parentElement ?? face;
	area.addEventListener("pointermove", (event) => {
		pointer = toCells(event.clientX, event.clientY);
		wake();
	});
	area.addEventListener("pointerdown", (event) => {
		pointer = toCells(event.clientX, event.clientY);
		if (!cat?.contains(event.target as Node)) {
			strike(pointer.x, pointer.y, 5);
		}
		wake();
	});
	const leave = () => {
		pointer = null;
		wake();
	};
	area.addEventListener("pointerleave", leave);
	area.addEventListener("pointercancel", leave);
	holdStill(area);
	new IntersectionObserver(([entry]) => {
		visible = entry.isIntersecting;
		if (!visible) {
			pointer = null;
		}
		wake();
	}).observe(face);

	strike(place.x + place.w / 2, place.y + place.h / 2, 3);
	wake();
}
