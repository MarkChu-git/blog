/**
 * Lights the wall of keys on the home page. The wall is complete without it (CSS keys in
 * global.css, "Keys"); where there is a graphics card, a rendered one with real lights and shadows
 * fades in over it. The renderer is only loaded there and then.
 */
const still = globalThis.matchMedia("(prefers-reduced-motion: reduce)");
const forced = globalThis.matchMedia("(forced-colors: active)");

/** Some browsers do not call drawing without a graphics card a caveat; the driver's name tells. */
function isSoftware(gl: WebGL2RenderingContext): boolean {
	const info = gl.getExtension("WEBGL_debug_renderer_info");
	const name: unknown = gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER);
	return /swiftshader|llvmpipe|softpipe|software|basic render/iu.test(String(name));
}

async function setupWall(face: HTMLElement) {
	const canvas = document.createElement("canvas");
	canvas.className = "wall-canvas";
	// Asked for here with the final attributes: the renderer gets the same context back.
	const context = canvas.getContext("webgl2", {
		alpha: false,
		antialias: true,
		powerPreference: "low-power",
		// Drawn by the processor it would cost more than it gives.
		failIfMajorPerformanceCaveat: true,
	});
	if (!context || isSoftware(context)) {
		return;
	}
	const { light } = await import("./wall/scene");
	face.insertBefore(canvas, null);
	light(face, canvas, still.matches);
}

const face = document.querySelector<HTMLElement>(".wall-face");
if (face && !forced.matches) {
	const start = () => {
		void setupWall(face);
	};
	if ("requestIdleCallback" in globalThis) {
		requestIdleCallback(start, { timeout: 1500 });
	} else {
		setTimeout(start, 300);
	}
}
