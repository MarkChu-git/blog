/**
 * Progressive-enhancement motion that CSS alone cannot do. Everything else (page transitions,
 * scroll reveals, reading progress, load-in) is plain CSS in src/styles/global.css.
 *
 * Glide highlight: any [data-glide] container gets one highlight pill that slides between its
 * [data-glide-item] children as the pointer moves.
 *
 * Light: tells every [data-light] surface and [data-lit] panel where the pointer is, as --lx and
 * --ly from its own corner, so one light falls on all of them.
 */

const reduceMotion = globalThis.matchMedia("(prefers-reduced-motion: reduce)");

function setupGlide(container: HTMLElement) {
	const pill = document.createElement("div");
	pill.className = "glide-pill";
	pill.setAttribute("aria-hidden", "true");
	container.insertBefore(pill, container.firstChild);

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

/** How far outside a panel the pointer still lights its edge, in px. */
const REACH = 160;

function setupLight(surfaces: HTMLElement[]) {
	let frame = 0;
	let x = 0;
	let y = 0;
	const shine = () => {
		frame = 0;
		// Read every box first, then write, so the page is laid out once per frame.
		const boxes = surfaces.map((el) => el.getBoundingClientRect());
		for (const [i, el] of surfaces.entries()) {
			const box = boxes[i];
			const near =
				x > box.left - REACH &&
				x < box.right + REACH &&
				y > box.top - REACH &&
				y < box.bottom + REACH;
			if (near) {
				el.style.setProperty("--lx", `${Math.round(x - box.left)}px`);
				el.style.setProperty("--ly", `${Math.round(y - box.top)}px`);
				el.dataset.near = "";
			} else if (el.dataset.near !== undefined) {
				delete el.dataset.near;
			}
		}
	};
	document.addEventListener(
		"pointermove",
		(event) => {
			if (event.pointerType !== "mouse") {
				return;
			}
			x = event.clientX;
			y = event.clientY;
			frame ||= requestAnimationFrame(shine);
		},
		{ passive: true },
	);
}

const surfaces = [...document.querySelectorAll<HTMLElement>("[data-light], [data-lit]")];
if (surfaces.length > 0) {
	setupLight(surfaces);
}
