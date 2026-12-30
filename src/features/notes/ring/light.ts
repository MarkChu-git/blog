/** The rendered ring under the thoughts, where there is a graphics card. */
import { whenLit } from "../../../scripts/gpu";

export function lightRing(view: HTMLElement, gone: AbortSignal): void {
	const barrel = view.querySelector("[data-barrel]");
	if (!barrel) {
		return;
	}
	whenLit([view], true, gone, async (canvas) => {
		const { light } = await import("./scene");
		if (!gone.aborted) {
			canvas.className = "ring-canvas";
			barrel.insertBefore(canvas, null);
			await light(view, canvas, gone);
		}
	});
}
