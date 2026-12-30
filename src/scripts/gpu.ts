/**
 * Lights what is made of something: the wall, the ring, the covers of series. All of it is complete
 * without it (global.css, "Keys", "The ring" and "Keycap"); where there is a graphics card, a
 * rendered one with real lights fades in over them. The renderer is only loaded there and then.
 */
import { onPage, whenIdle, whenNear, still } from "./page";

const forced = globalThis.matchMedia("(forced-colors: active)");

/**
 * When the page is there and has stopped moving. Starting a renderer keeps the graphics card busy,
 * and what moves would stand still: the change of pages, or the page somebody is still on while
 * this one is made ready behind it.
 */
function onceArrived(run: () => void): void {
	if ("prerendering" in document && document.prerendering) {
		const again = () => {
			onceArrived(run);
		};
		document.addEventListener("prerenderingchange", again, { once: true });
		return;
	}
	/** Another one, of the theme say, can take the place of the first. */
	const wait = () => {
		const change = document.activeViewTransition;
		// The raised key of the masthead, on its way to the one that was pressed.
		const key = document.querySelector("[data-mark]")?.getAnimations() ?? [];
		const moving = [...(change ? [change] : []), ...key].map(({ finished }) => finished);
		if (moving.length > 0) {
			void Promise.allSettled(moving).then(wait);
		} else {
			run();
		}
	};
	// The transition begins with the first picture of the page.
	requestAnimationFrame(() => {
		requestAnimationFrame(wait);
	});
}

/** Until it turns out that there is none: then no page asks again. */
let hasCard = true;

/** Some browsers do not call drawing without a graphics card a caveat; the driver's name tells. */
function isSoftware(gl: WebGL2RenderingContext): boolean {
	const info = gl.getExtension("WEBGL_debug_renderer_info");
	const name: unknown = gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER);
	return /swiftshader|llvmpipe|softpipe|software|basic render/iu.test(String(name));
}

/**
 * A canvas that a graphics card draws on, or nothing where there is none: drawn by the processor it
 * would cost more than it gives. Asked for with its final attributes, because the renderer gets the
 * same context back. A browser has only a few of them, so it is given back when the page is gone,
 * and what is drawn on it ends as it does when a graphics card is lost.
 */
function litCanvas(alpha: boolean, gone: AbortSignal, className = ""): HTMLCanvasElement | null {
	if (gone.aborted || !hasCard) {
		return null;
	}
	const canvas = document.createElement("canvas");
	canvas.className = className;
	const context = canvas.getContext("webgl2", {
		alpha,
		antialias: !alpha,
		powerPreference: "low-power",
		failIfMajorPerformanceCaveat: true,
	});
	if (!context || isSoftware(context)) {
		hasCard = false;
		context?.getExtension("WEBGL_lose_context")?.loseContext();
		return null;
	}
	gone.addEventListener("abort", () => {
		context.getExtension("WEBGL_lose_context")?.loseContext();
	});
	return canvas;
}

/** The wall of keys. */
async function lightWall(face: HTMLElement, gone: AbortSignal): Promise<void> {
	const canvas = litCanvas(false, gone, "wall-canvas");
	if (canvas) {
		const { light } = await import("./wall/scene");
		if (gone.aborted) {
			return;
		}
		face.insertBefore(canvas, null);
		light(face, canvas, still.matches, gone);
	}
}

async function startRing(view: HTMLElement, gone: AbortSignal): Promise<void> {
	const barrel = view.querySelector("[data-barrel]");
	const canvas = barrel && litCanvas(true, gone, "ring-canvas");
	if (canvas) {
		const { light } = await import("./ring/scene");
		if (gone.aborted) {
			return;
		}
		barrel.insertBefore(canvas, null);
		await light(view, canvas, gone);
	}
}

/** The ring under the thoughts. */
export function lightRing(view: HTMLElement, gone: AbortSignal): void {
	if (forced.matches) {
		return;
	}
	onceArrived(() => {
		whenNear([view], gone, () => {
			void startRing(view, gone);
		});
	});
}

/** What there is of it on this page, but for the ring (focus.ts). */
function lightAll(page: HTMLElement, gone: AbortSignal): void {
	const face = page.querySelector<HTMLElement>(".wall-face");
	const covers = [...page.querySelectorAll<HTMLElement>("[data-keycap]")];
	if (forced.matches || (!face && covers.length === 0)) {
		return;
	}
	onceArrived(() => {
		if (face) {
			whenNear([face], gone, () => {
				void lightWall(face, gone);
			});
		}
		whenNear(covers, gone, () => {
			const canvas = litCanvas(true, gone);
			if (canvas) {
				void import("./cover/scene").then(({ light }) => {
					if (!gone.aborted) {
						light(covers, canvas, still.matches);
					}
				});
			}
		});
	});
}

onPage((page, gone) => {
	whenIdle(() => {
		lightAll(page, gone);
	});
});
