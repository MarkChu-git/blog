// What films, sounds and links to other sites do. article.ts brings it to the pages that have one.
import { workDecks } from "./deck";
import { bringPosts } from "./posts";
import { workSounds } from "./sound";

/** A film that starts by itself waits for whoever wants nothing to move, and can be started. */
function stillFilms() {
	if (!matchMedia("(prefers-reduced-motion: reduce)").matches) {
		return;
	}
	for (const film of document.querySelectorAll<HTMLVideoElement>(".prose video[autoplay]")) {
		film.autoplay = false;
		film.controls = true;
		film.pause();
	}
}

/** A picture of another site may be gone. The card has a shape without one too. */
function dropMissingCovers() {
	for (const cover of document.querySelectorAll<HTMLImageElement>("img.embed-cover")) {
		if (cover.complete && cover.naturalWidth === 0 && cover.currentSrc) {
			cover.remove();
		} else {
			cover.addEventListener("error", () => {
				cover.remove();
			});
		}
	}
}

stillFilms();
dropMissingCovers();
workSounds();
workDecks();
bringPosts();
