/**
 * For what is made of something: the wall, the ring, the covers of series. All of it is complete
 * without this, in CSS; where there is a graphics card, a rendered one with real lights fades in
 * over it. Each has a `light.ts` of its own beside it that says what is drawn. Here is only when
 * one may begin, and the canvas for it.
 */
import { onPage, whenIdle, whenNear } from "./page";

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
function litCanvas(alpha: boolean, gone: AbortSignal): HTMLCanvasElement | null {
	if (gone.aborted || !hasCard) {
		return null;
	}
	const canvas = document.createElement("canvas");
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

/** Draws the light of what it was given, on a canvas that is on no page yet. */
type Draw = (canvas: HTMLCanvasElement, gone: AbortSignal) => Promise<void>;

/**
 * Draws once, when the page has arrived and one of them is near, if there is a graphics card.
 * `alpha` is for a light that lies over something. Never with forced colours: a light is nothing
 * but colour.
 */
export function whenLit(
	elements: Iterable<Element>,
	alpha: boolean,
	gone: AbortSignal,
	draw: Draw,
): void {
	if (forced.matches) {
		return;
	}
	onceArrived(() => {
		whenNear(elements, gone, () => {
			const canvas = litCanvas(alpha, gone);
			if (canvas) {
				void draw(canvas, gone);
			}
		});
	});
}

/** The same for all that a selector finds, on every page that has one. */
export function lightAll(
	selector: string,
	alpha: boolean,
	draw: (found: HTMLElement[], ...rest: Parameters<Draw>) => Promise<void>,
): void {
	onPage((page, gone) => {
		whenIdle(() => {
			const found = [...page.querySelectorAll<HTMLElement>(selector)];
			if (found.length > 0) {
				whenLit(found, alpha, gone, async (canvas) => {
					await draw(found, canvas, gone);
				});
			}
		});
	});
}
