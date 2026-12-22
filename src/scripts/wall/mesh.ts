import { Geometry, Mesh, Program, Texture, type OGLRenderingContext } from "ogl";

import { SEAT, WALL, type Block } from "../../ui/keys";
import { keyShape } from "./geometry";
import { BED_TONE, RIGS, type Rig } from "./rig";
import { BED, fragment, vertex } from "./shader";

/** Width of the seam between two keys, in cells. */
export const SEAM = 0.07;
/** Distance of the eye from the wall, in cells. */
export const EYE = 15;

export interface MeshKey extends Block {
	/** Place in `TONES`. */
	tone: number;
}

/**
 * The keys as one lit mesh. `raise` sets how high a key stands over the wall, in cells; the change
 * is seen after `update`.
 */
export function wallMesh(gl: OGLRenderingContext, keys: readonly MeshKey[], seat: Block = SEAT) {
	const shape = keyShape();
	const count = keys.length + 1;
	const rects = new Float32Array(count * 4);
	const states = new Float32Array(count * 2);
	const { columns, rows } = WALL;
	// Two halves: which key covers a cell, and below it how high that key is.
	const cells = new Float32Array(columns * rows * 2 * 4).fill(BED - 1);
	const covered = keys.map(({ x, y, w, h }) =>
		Array.from({ length: w * h }, (_, i) => (y + Math.floor(i / w)) * columns + x + (i % w)),
	);
	const raise = (i: number, height: number) => {
		states[i * 2] = height;
		for (const cell of covered[i]) {
			cells[(cell + columns * rows) * 4] = height;
		}
	};
	for (const [i, { x, y, w, h, tone }] of keys.entries()) {
		const rect = [x + w / 2, y + h / 2, (w - SEAM) / 2, (h - SEAM) / 2];
		rects.set(rect, i * 4);
		states[i * 2 + 1] = tone;
		for (const cell of covered[i]) {
			cells.set(rect, cell * 4);
		}
		raise(i, 0);
	}
	rects.set([columns / 2, rows / 2, columns, rows], keys.length * 4);
	states.set([BED, BED_TONE], keys.length * 2);

	const texture = new Texture(gl, {
		image: cells,
		width: columns,
		height: rows * 2,
		type: gl.FLOAT,
		format: gl.RGBA,
		internalFormat: (gl as WebGL2RenderingContext).RGBA32F,
		minFilter: gl.NEAREST,
		magFilter: gl.NEAREST,
		generateMipmaps: false,
		flipY: false,
	});
	const geometry = new Geometry(gl, {
		position: { size: 3, data: shape.position },
		profile: { size: 4, data: shape.profile },
		index: { data: shape.index },
		rect: { size: 4, data: rects, instanced: 1 },
		key: { size: 2, data: states, instanced: 1, usage: gl.DYNAMIC_DRAW },
	});
	const uniforms = {
		uKeys: { value: texture },
		uMaterial: { value: [[0], [0], [0], [0], [0]] as number[][] },
		uView: { value: [0, 0, columns, rows] },
		uEye: { value: [columns / 2, rows / 2, EYE] },
		uLamp: { value: [0, 0, 1, 1] },
		uLampColor: { value: [0, 0, 0] },
		uWindow: { value: RIGS.dark.window },
		uWindowColor: { value: RIGS.dark.windowColor },
		uSky: { value: RIGS.dark.sky },
		uStudio: { value: 1 },
		uSeat: { value: [seat.x + seat.w / 2, seat.y + seat.h / 2, (seat.w + SEAM) / 2] },
		uCat: { value: [seat.x + seat.w / 2, seat.y + seat.h / 2, 1.6, 0] },
		uExposure: { value: 1 },
	};
	const program = new Program(gl, { vertex, fragment, uniforms, cullFace: false });
	return {
		mesh: new Mesh(gl, { geometry, program, frustumCulled: false }),
		uniforms,
		raise,
		update: () => {
			geometry.attributes.key.needsUpdate = true;
			texture.needsUpdate = true;
		},
		/** What of a theme's lighting stays the same whatever the lamp does. */
		lightWith: (rig: Rig) => {
			uniforms.uWindow.value = rig.window;
			uniforms.uWindowColor.value = rig.windowColor;
			uniforms.uSky.value = rig.sky;
			uniforms.uStudio.value = rig.studio;
			uniforms.uExposure.value = rig.exposure;
		},
	};
}
