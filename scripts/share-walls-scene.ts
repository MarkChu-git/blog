import { Renderer } from "ogl";

import { wallMesh, EYE, type MeshKey } from "../src/features/wall/mesh";
import { parseColor, RIGS } from "../src/features/wall/rig";

export interface Shot {
	keys: MeshKey[];
	/** Place in `keys` of the key with the title: it stands a little higher than the others. */
	title: number;
	materials: string[];
	view: [number, number, number, number];
	cat: boolean;
	width: number;
	height: number;
}

/** Runs in the browser: one still of the wall in daylight, as a data address. */
function shoot({ keys, title, materials, view, cat, width, height }: Shot): string {
	const renderer = new Renderer({
		width,
		height,
		dpr: 1,
		antialias: true,
		preserveDrawingBuffer: true,
	});
	const { mesh, uniforms, raise, update, lightWith } = wallMesh(renderer.gl, keys);
	const rig = RIGS.light;
	const [x, y, w, h] = view;
	lightWith(rig);
	uniforms.uMaterial.value = materials.map(parseColor);
	uniforms.uView.value = view;
	uniforms.uEye.value = [x + w / 2, y + h / 2, EYE];
	uniforms.uWindow.value = [x + 2, -9, 8, 2.4];
	uniforms.uLamp.value = [x + 3, 0, 3.4, rig.lampSize];
	uniforms.uLampColor.value = rig.lampColor.map((c) => c * 1.4);
	uniforms.uExposure.value = 1.06;
	if (!cat) {
		uniforms.uSeat.value = [-50, -50, 0.1];
		uniforms.uCat.value = [-50, -50, 0.1, 0];
	}
	raise(title, 0.05);
	update();
	renderer.render({ scene: mesh });
	return renderer.gl.canvas.toDataURL("image/png");
}

Object.assign(globalThis, { shoot });
