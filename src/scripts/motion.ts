/**
 * Progressive-enhancement motion that CSS alone cannot do. Everything else (page transitions,
 * scroll reveals, reading progress, load-in) is plain CSS in src/styles/global.css.
 *
 * Glide highlight: any [data-glide] container gets one highlight pill that slides between its
 * [data-glide-item] children as the pointer moves.
 *
 * Previews: in a [data-index] the nth [data-preview] belongs to the nth item, and shows when the
 * pointer or the focus is on it. The last one stays when the pointer leaves.
 *
 * Tray: the masthead draws in to the cat and the key you are on while you read on. Scrolling up,
 * the pointer, a tap or the keyboard opens it.
 *
 * Glow: tells the panels of src/ui/Glow.tsx that React does not run where the pointer is.
 */

const reduceMotion = globalThis.matchMedia("(prefers-reduced-motion: reduce)");

function setupGlide(container: HTMLElement) {
	const pill = document.createElement("div");
	pill.className = "glide-pill";
	pill.setAttribute("aria-hidden", "true");
	container.insertBefore(pill, container.firstChild);

	const items = [...container.querySelectorAll<HTMLElement>("[data-glide-item]")];
	const previews = [
		...(container.closest("[data-index]")?.querySelectorAll<HTMLElement>("[data-preview]") ?? []),
	];
	let current: HTMLElement | null = null;

	const show = (item: HTMLElement) => {
		if (item === current) {
			return;
		}
		const box = container.getBoundingClientRect();
		const rect = item.getBoundingClientRect();
		const first = pill.style.opacity !== "1";
		// First appearance: place it instantly, then slide on later moves.
		if (first || reduceMotion.matches) {
			pill.dataset.snap = "";
		}
		pill.style.transform = `translateY(${rect.top - box.top}px)`;
		pill.style.height = `${rect.height}px`;
		pill.style.opacity = "1";
		if (first || reduceMotion.matches) {
			pill.getBoundingClientRect(); // commit the snap before re-enabling transitions
			delete pill.dataset.snap;
		}
		current = item;
		const row = items.indexOf(item);
		for (const [i, preview] of previews.entries()) {
			preview.toggleAttribute("data-active", i === row);
		}
	};

	const hide = () => {
		pill.style.opacity = "0";
		current = null;
	};

	container.addEventListener("pointerover", (e) => {
		if (e.pointerType !== "mouse") {
			return;
		}
		const item = (e.target as Element).closest<HTMLElement>("[data-glide-item]");
		if (item && container.contains(item)) {
			show(item);
		}
	});
	container.addEventListener("pointerleave", hide);
	container.addEventListener("focusin", (e) => {
		const t = e.target as Element;
		if (!t.matches(":focus-visible")) {
			return;
		}
		const item = t.closest<HTMLElement>("[data-glide-item]");
		if (item) {
			show(item);
		}
	});
	container.addEventListener("focusout", hide);
}

for (const el of document.querySelectorAll<HTMLElement>("[data-glide]")) {
	setupGlide(el);
}

/** How far a scroll has to go in one direction before it counts as meant. */
const MEANT = 24;
/** The tray never draws in above this line. */
const TOP = 160;

// Safari on a phone only applies :active on a page that listens for touches.
function listen() {
	// Listening is all it takes.
}
document.addEventListener("touchstart", listen, { passive: true });

let turned = window.scrollY;
let last = turned;
window.addEventListener(
	"scroll",
	() => {
		const y = window.scrollY;
		const { dataset } = document.documentElement;
		const isTucked = "tucked" in dataset;
		// Measured from where the scroll last went the way that would change nothing.
		if (isTucked ? y > last : y < last) {
			turned = y;
		}
		last = y;
		if (y < TOP || (isTucked && turned - y > MEANT)) {
			delete dataset.tucked;
			turned = y;
		} else if (!isTucked && y - turned > MEANT) {
			dataset.tucked = "";
			turned = y;
		}
	},
	{ passive: true },
);

const tray = document.querySelector<HTMLElement>("[data-tray]");

// The attribute, not :hover: a tap would leave that on until the next one.
tray?.addEventListener("pointerenter", (e) => {
	if (e.pointerType === "mouse") {
		tray.dataset.open = "";
	}
});
tray?.addEventListener("pointerleave", () => {
	delete tray.dataset.open;
});
// A finger cannot point first, so on a drawn-in tray the first tap only opens it.
let isOpening = false;
tray?.addEventListener(
	"pointerdown",
	(e) => {
		isOpening = e.pointerType === "touch" && "tucked" in document.documentElement.dataset;
	},
	{ passive: true },
);
tray?.addEventListener(
	"click",
	(e) => {
		if (!isOpening) {
			return;
		}
		isOpening = false;
		e.preventDefault();
		e.stopPropagation();
		delete document.documentElement.dataset.tucked;
		turned = window.scrollY;
	},
	{ capture: true },
);

/** The angle and the nearness to an edge that BorderGlow works out in an island. */
document.addEventListener(
	"pointermove",
	(e) => {
		const card = (e.target as Element).closest<HTMLElement>(".border-glow-card");
		if (!card || e.pointerType === "touch" || tray?.contains(card)) {
			return;
		}
		const box = card.getBoundingClientRect();
		const x = (e.clientX - box.left) / (box.width / 2) - 1;
		const y = (e.clientY - box.top) / (box.height / 2) - 1;
		const near = Math.min(Math.max(Math.abs(x), Math.abs(y)), 1);
		const angle = Math.atan2(y * box.height, x * box.width) * (180 / Math.PI) + 90;
		card.style.setProperty("--edge-proximity", (near * 100).toFixed(3));
		card.style.setProperty("--cursor-angle", `${angle.toFixed(3)}deg`);
	},
	{ passive: true },
);
