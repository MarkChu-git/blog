// The player of another site, in the text as that site made it (src/components/LinkFace.astro). One
// is a page of its own, of up to some megabytes, and the browser would fetch it from three screens
// away: it is put in the page when somebody is about to see it. Not a frame without an address until
// then: that would be a page of this site, and its sandbox none. blocks.ts brings this to the pages
// that have one.
import { dressed, onTheme } from "./on-theme";
import { whenNear } from "./page";

/** In the theme of the page, also when that changes: but nobody's song ends because of it. */
function dress(frame: HTMLIFrameElement, gone: AbortSignal) {
	const address = frame.getAttribute("src") ?? "";
	frame.src = dressed(address);
	if (frame.getAttribute("src") === address) {
		return;
	}
	let isUsed = false;
	// All that is heard of a press inside of it: the page is no longer what is worked with.
	const press = () => {
		isUsed ||= document.activeElement === frame;
	};
	addEventListener("blur", press, { signal: gone });
	onTheme(() => {
		const src = dressed(address);
		if (!isUsed && frame.getAttribute("src") !== src) {
			frame.src = src;
		}
	}, gone);
}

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
				dress(frame, gone);
				player?.replaceWith(frame);
			}
		});
	}
}
