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
 * Tray: the masthead steps aside while you read on, and comes back as soon as you scroll up.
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
/** The tray never leaves above this line. */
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
