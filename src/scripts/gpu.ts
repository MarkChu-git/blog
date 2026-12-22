/**
 * Lights the two things on the home page that are made of something. Both are complete without it
 * (global.css, "Keys" and "The ring"); where there is a graphics card, a rendered one with real
 * lights fades in over them. The renderer is only loaded there and then.
 */
const forced = globalThis.matchMedia("(forced-colors: active)");
const still = globalThis.matchMedia("(prefers-reduced-motion: reduce)");

/** Some browsers do not call drawing without a graphics card a caveat; the driver's name tells. */
function isSoftware(gl: WebGL2RenderingContext): boolean {
	const info = gl.getExtension("WEBGL_debug_renderer_info");
	const name: unknown = gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER);
	return /swiftshader|llvmpipe|softpipe|software|basic render/iu.test(String(name));
}

/**
 * A canvas that a graphics card draws on, or nothing where there is none: drawn by the processor it
 * would cost more than it gives. Asked for with its final attributes, because the renderer gets the
 * same context back.
 */
function litCanvas(className: string, alpha: boolean): HTMLCanvasElement | null {
	const canvas = document.createElement("canvas");
	canvas.className = className;
	const context = canvas.getContext("webgl2", {
		alpha,
		antialias: !alpha,
		powerPreference: "low-power",
		failIfMajorPerformanceCaveat: true,
	});
	return context && !isSoftware(context) ? canvas : null;
}

/** The wall of keys. */
export async function lightWall(face: HTMLElement): Promise<void> {
	const canvas = forced.matches ? null : litCanvas("wall-canvas", false);
	if (canvas) {
		const { light } = await import("./wall/scene");
		face.insertBefore(canvas, null);
		light(face, canvas, still.matches);
	}
}

/** The ring under the thoughts. */
export async function lightRing(view: HTMLElement): Promise<void> {
	const barrel = view.querySelector("[data-barrel]");
	const canvas = forced.matches || !barrel ? null : litCanvas("ring-canvas", true);
	if (barrel && canvas) {
		const { light } = await import("./ring/scene");
		barrel.insertBefore(canvas, null);
		await light(view, canvas);
	}
}
