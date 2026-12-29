/**
 * Tells the panels of src/ui/Glow.tsx where the pointer is. Fetched when it first moves
 * (motion.ts).
 */

/** The angle and the nearness to an edge that BorderGlow works out where React runs. */
function follow(e: PointerEvent) {
	const card = (e.target as Element).closest<HTMLElement>(".border-glow-card");
	if (!card || e.pointerType === "touch") {
		return;
	}
	const box = card.getBoundingClientRect();
	const x = (e.clientX - box.left) / (box.width / 2) - 1;
	const y = (e.clientY - box.top) / (box.height / 2) - 1;
	const near = Math.min(Math.max(Math.abs(x), Math.abs(y)), 1);
	const angle = Math.atan2(y * box.height, x * box.width) * (180 / Math.PI) + 90;
	// The tray has two more, for when it is on its way (tray.ts).
	const shells = card.closest("[data-tray]")?.querySelectorAll<HTMLElement>(".border-glow-card");
	for (const { style } of shells ?? [card]) {
		style.setProperty("--edge-proximity", (near * 100).toFixed(3));
		style.setProperty("--cursor-angle", `${angle.toFixed(3)}deg`);
	}
}

/** `first` is the move that this was fetched for: the pointer may rest where it is now. */
export function setupGlow(first: PointerEvent) {
	follow(first);
	document.addEventListener("pointermove", follow);
}
