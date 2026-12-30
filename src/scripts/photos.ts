// The arrows and dots of a post with several pictures (src/components/Instagram.astro). The
// pictures are a scroller, so a finger needs none of this. blocks.ts
// brings it to the pages that have one.

/** Which picture is in front, for a scroller that is as wide as each of them. */
export const placeIn = (left: number, width: number): number =>
	width > 0 ? Math.round(left / width) : 0;

function turn(post: Element) {
	const track = post.querySelector(".insta-track");
	const back = post.querySelector("button");
	const next = back?.nextElementSibling;
	const dots = next?.nextElementSibling;
	if (
		!(track instanceof HTMLElement && dots instanceof HTMLElement) ||
		!(back && next instanceof HTMLButtonElement)
	) {
		return;
	}
	const show = () => {
		const place = placeIn(track.scrollLeft, track.clientWidth);
		for (const [at, dot] of [...dots.children].entries()) {
			dot.toggleAttribute("data-at", at === place);
		}
		// A key that goes away while it is used would leave the keyboard nowhere.
		const used = document.activeElement;
		back.hidden = place === 0;
		next.hidden = place === dots.childElementCount - 1;
		if ((used === back && back.hidden) || (used === next && next.hidden)) {
			track.focus({ preventScroll: true });
		}
	};
	dots.hidden = false;
	show();
	track.addEventListener("scroll", show, { passive: true });
	back.addEventListener("click", () => {
		track.scrollBy({ left: -track.clientWidth });
	});
	next.addEventListener("click", () => {
		track.scrollBy({ left: track.clientWidth });
	});
}

export function workPhotos(page: HTMLElement): void {
	for (const post of page.querySelectorAll(".insta-photos")) {
		turn(post);
	}
}
