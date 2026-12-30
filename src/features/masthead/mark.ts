/**
 * Puts the raised key of the masthead's tray where the server draws it
 * (src/features/masthead/Masthead.tsx): under the key of the page you are on, or out of sight on a
 * page that is not in the menu.
 */
export function standMark(tray: HTMLElement): void {
	const mark = tray.querySelector<HTMLElement>("[data-mark]");
	const [home, ...others] = tray.querySelectorAll<HTMLElement>("[data-stop]");
	if (!mark) {
		return;
	}
	const current = tray.querySelector<HTMLElement>("[data-stop][aria-current]");
	delete tray.dataset.slide;
	mark.removeAttribute("style");
	mark.hidden = !current;
	mark.dataset.mark = current === home ? "plain" : "";
	const place = current?.closest("li") ?? current ?? tray.querySelector("[data-tray-row]");
	if (place && mark.parentElement !== place) {
		place.insertBefore(mark, place.firstChild);
	}
	for (const key of [home, ...others]) {
		delete key.dataset.near;
	}
}
