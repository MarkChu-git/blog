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
 * Glow: tells the panels of src/ui/Glow.tsx where the pointer is.
 *
 * Presses: one that comes while the page is still changing ends the change and reaches what it was
 * meant for.
 */
import { passing, soon } from "./arrival";
import "./tray";

const reduceMotion = globalThis.matchMedia("(prefers-reduced-motion: reduce)");

function setupGlide(container: HTMLElement) {
	const pill = document.createElement("div");
	pill.className = "glide-pill";
	pill.setAttribute("aria-hidden", "true");
	container.insertBefore(pill, container.firstChild);

	const items = [...container.querySelectorAll<HTMLElement>("[data-glide-item]")];
	const previews = container.closest("[data-index]")?.querySelectorAll("[data-preview]") ?? [];
	let current: HTMLElement | null = null;

	const show = (item: HTMLElement) => {
		if (item === current) {
			return;
		}
		const box = container.getBoundingClientRect();
		const rect = item.getBoundingClientRect();
		// First appearance: place it instantly, then slide on later moves.
		pill.toggleAttribute("data-snap", !current || reduceMotion.matches);
		pill.style.transform = `translateY(${rect.top - box.top}px)`;
		pill.style.height = `${rect.height}px`;
		pill.style.opacity = "1";
		pill.getBoundingClientRect(); // commit the snap before re-enabling transitions
		delete pill.dataset.snap;
		current = item;
		const row = items.indexOf(item);
		for (const [i, preview] of [...previews].entries()) {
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
		if (item) {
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

/**
 * The ring under the thoughts turns by itself; the mouse and the keys are fetched (focus.ts), and
 * are there before it is reached: a first tap that comes too early would be lost.
 */
const lens = document.querySelector<HTMLElement>("[data-focus]");
if (lens) {
	const near = new IntersectionObserver(
		(entries) => {
			if (entries.some((entry) => entry.isIntersecting)) {
				near.disconnect();
				void import("./focus");
			}
		},
		{ rootMargin: "600px" },
	);
	near.observe(lens);
}

// Safari on a phone only applies :active on a page that listens for touches.
function listen() {
	// Listening is all it takes.
}
document.addEventListener("touchstart", listen, { passive: true });

/** A press while the page was changing: the browser gives it to the root, whatever it was on. */
let isEarly = false;
document.addEventListener(
	"pointerdown",
	() => {
		const moving = passing();
		isEarly = moving.length > 0;
		for (const animation of moving) {
			animation.finish();
		}
	},
	{ passive: true },
);
document.addEventListener("click", (e) => {
	if (!isEarly || e.target !== document.documentElement) {
		return;
	}
	isEarly = false;
	// The pictures are taken away with the next frame, and then the page is there to be asked.
	soon(() => {
		document
			.elementFromPoint(e.clientX, e.clientY)
			?.closest("a, button, summary")
			?.dispatchEvent(new MouseEvent("click", e));
	});
});

/** The angle and the nearness to an edge that BorderGlow works out where React runs. */
document.addEventListener(
	"pointermove",
	(e) => {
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
	},
	{ passive: true },
);
