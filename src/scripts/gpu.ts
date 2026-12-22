/**
 * Lights what is made of something: the wall, the ring, the covers of series. All of it is complete
 * without it (global.css, "Keys", "The ring" and "Keycap"); where there is a graphics card, a
 * rendered one with real lights fades in over them. The renderer is only loaded there and then.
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
function litCanvas(alpha: boolean, className = ""): HTMLCanvasElement | null {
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
async function lightWall(face: HTMLElement): Promise<void> {
	const canvas = forced.matches ? null : litCanvas(false, "wall-canvas");
	if (canvas) {
		const { light } = await import("./wall/scene");
		face.insertBefore(canvas, null);
		light(face, canvas, still.matches);
	}
}

/** The ring under the thoughts. */
export async function lightRing(view: HTMLElement): Promise<void> {
	const barrel = view.querySelector("[data-barrel]");
	const canvas = forced.matches || !barrel ? null : litCanvas(true, "ring-canvas");
	if (barrel && canvas) {
		const { light } = await import("./ring/scene");
		barrel.insertBefore(canvas, null);
		await light(view, canvas);
	}
}

/** The pictures of series, from when the first of them is near. */
function lightCovers(covers: HTMLElement[]) {
	const near = new IntersectionObserver(
		(entries) => {
			if (entries.some((entry) => entry.isIntersecting)) {
				near.disconnect();
				const canvas = litCanvas(true);
				if (canvas) {
					void import("./cover/scene").then(({ light }) => {
						light(covers, canvas, still.matches);
					});
				}
			}
		},
		{ rootMargin: "600px" },
	);
	for (const cover of covers) {
		near.observe(cover);
	}
}

/** What there is of it on this page, but for the ring (focus.ts). */
export function lightAll(): void {
	const face = document.querySelector<HTMLElement>(".wall-face");
	if (face) {
		void lightWall(face);
	}
	if (!forced.matches) {
		lightCovers([...document.querySelectorAll<HTMLElement>("[data-keycap]")]);
	}
}
