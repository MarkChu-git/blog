// What films, sounds and links to other sites do. parts.ts brings it to the pages that have one.
import { onPage } from "./page";
import { workPhotos } from "./photos";
import { bringPlayers } from "./players";
import { bringPosts } from "./posts";
import { workSounds } from "./sound";

/** A film that starts by itself waits for whoever wants nothing to move, and can be started. */
function stillFilms(page: HTMLElement) {
	if (!matchMedia("(prefers-reduced-motion: reduce)").matches) {
		return;
	}
	for (const film of page.querySelectorAll<HTMLVideoElement>(".prose video[autoplay]")) {
		film.autoplay = false;
		film.controls = true;
		film.pause();
	}
}

/** A picture of another site may be gone. The card has a shape without one too. */
function dropMissingCovers(page: HTMLElement) {
	for (const cover of page.querySelectorAll<HTMLImageElement>("img.embed-cover")) {
		if (cover.complete && cover.naturalWidth === 0 && cover.currentSrc) {
			cover.remove();
		} else {
			cover.addEventListener("error", () => {
				cover.remove();
			});
		}
	}
}

onPage((page, gone) => {
	stillFilms(page);
	dropMissingCovers(page);
	workSounds(page, gone);
	workPhotos(page);
	bringPosts(page, gone);
	bringPlayers(page, gone);
});
