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
export function litCanvas(className: string, alpha: boolean): HTMLCanvasElement | null {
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
