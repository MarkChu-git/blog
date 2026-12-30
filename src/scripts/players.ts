// The player of another site, in the text as that site made it (src/components/LinkFace.astro). One
// is a page of its own, of up to some megabytes, and the browser would fetch it from three screens
// away: it is put in the page when somebody is about to see it. Not a frame without an address until
// then: that would be a page of this site, and its sandbox none. blocks.ts brings this to the pages
// that have one.
import { whenNear } from "./page";

export function bringPlayers(page: HTMLElement, gone: AbortSignal): void {
	for (const figure of page.querySelectorAll(".embed-own")) {
		whenNear([figure], gone, () => {
			const player = figure.querySelector("template");
			const frame = player?.content.querySelector("iframe");
			if (frame) {
				frame.addEventListener("load", () => {
					// The card that was in its place.
					figure.querySelector(".embed-wait")?.setAttribute("hidden", "");
				});
				player?.replaceWith(frame);
			}
		});
	}
}
