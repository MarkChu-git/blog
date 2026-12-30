/**
 * The keys `j` and `k`, fetched with the first press. Moves focus to the next (1) or previous (-1)
 * row of the page's lists; false without any.
 */
export function stepRow(direction: 1 | -1): boolean {
	const links = [...document.querySelectorAll<HTMLElement>("[data-glide-item]")].flatMap((row) => {
		const link = row.querySelector<HTMLElement>("a[href]");
		return link ? [link] : [];
	});
	if (links.length === 0) {
		return false;
	}
	const row = document.activeElement?.closest("[data-glide-item]");
	const current = links.findIndex((link) => row?.contains(link));
	// From nowhere, start with the first row that is on screen.
	const visible = links.findIndex((link) => link.getBoundingClientRect().top >= 0);
	const index = current === -1 ? Math.max(0, visible) : current + direction;
	const link = links[Math.min(links.length - 1, Math.max(0, index))];
	link.focus({ preventScroll: true });
	link.scrollIntoView({ block: "center" });
	return true;
}
