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
 * Glow: glow.ts tells the panels of src/ui/Glow.tsx where the pointer is.
 *
 * Presses: one that comes while the page is still changing ends the change and reaches what it was
 * meant for.
 */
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

/* While the page is changing the browser gives a press to the root, whatever it was on. So a press
   ends the change, which takes its pictures away at once, and the click goes to what is there. */
function press() {
	document.activeViewTransition?.skipTransition();
}
document.addEventListener("pointerdown", press);
// Also because Safari on a phone only applies :active on a page that listens for touches.
document.addEventListener("touchstart", press, { passive: true });
document.addEventListener("click", (e) => {
	if (e.isTrusted && e.target === document.documentElement) {
		document.elementFromPoint(e.clientX, e.clientY)?.dispatchEvent(new MouseEvent("click", e));
	}
});

// Nobody sees the light before the pointer moves, and on a phone nobody ever does.
document.addEventListener(
	"pointermove",
	(e) => {
		import("./glow")
			.then(({ setupGlow }) => {
				setupGlow(e);
			})
			.catch(() => null); // Offline, say: the panels only stay unlit.
	},
	{ once: true },
);
