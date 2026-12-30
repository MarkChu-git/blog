/**
 * Tells the panels of src/ui/Glow.tsx where the pointer is. Fetched when it first moves
 * (motion.ts).
 */

/** The angle and the nearness to an edge that BorderGlow works out where React runs. */
function follow(e: PointerEvent) {
	const card = (e.target as Element).closest<HTMLElement>(".border-glow-card");
	// The light of the tray stands still (global.css, "Border glow").
	if (!card || e.pointerType === "touch" || card.closest("[data-tray]")) {
		return;
	}
	const box = card.getBoundingClientRect();
	const x = (e.clientX - box.left) / (box.width / 2) - 1;
	const y = (e.clientY - box.top) / (box.height / 2) - 1;
	const near = Math.min(Math.max(Math.abs(x), Math.abs(y)), 1);
	const angle = Math.atan2(y * box.height, x * box.width) * (180 / Math.PI) + 90;
	card.style.setProperty("--edge-proximity", (near * 100).toFixed(3));
	card.style.setProperty("--cursor-angle", `${angle.toFixed(3)}deg`);
}

/** `first` is the move that this was fetched for: the pointer may rest where it is now. */
export function setupGlow(first: PointerEvent) {
	follow(first);
	document.addEventListener("pointermove", follow);
}
