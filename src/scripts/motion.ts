/**
 * Progressive-enhancement motion that CSS alone cannot do.
 * Everything else (page transitions, scroll reveals, reading progress,
 * load-in) is plain CSS in src/styles/global.css.
 *
 * Glide highlight: any [data-glide] container gets one highlight pill that
 * slides between its [data-glide-item] children as the pointer moves.
 */

const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

function setupGlide(container: HTMLElement) {
	const pill = document.createElement("div");
	pill.className = "glide-pill";
	pill.setAttribute("aria-hidden", "true");
	container.insertBefore(pill, container.firstChild);

	let current: HTMLElement | null = null;

	const show = (item: HTMLElement) => {
		if (item === current) return;
		const box = container.getBoundingClientRect();
		const rect = item.getBoundingClientRect();
		const first = pill.style.opacity !== "1";
		// First appearance: place it instantly, then slide on later moves.
		if (first || reduceMotion.matches) pill.setAttribute("data-snap", "");
		pill.style.transform = `translateY(${rect.top - box.top}px)`;
		pill.style.height = `${rect.height}px`;
		pill.style.opacity = "1";
		if (first || reduceMotion.matches) {
			void pill.offsetHeight; // commit the snap before re-enabling transitions
			pill.removeAttribute("data-snap");
		}
		current = item;
	};

	const hide = () => {
		pill.style.opacity = "0";
		current = null;
	};

	container.addEventListener("pointerover", (e) => {
		if (e.pointerType !== "mouse") return;
		const item = (e.target as Element).closest<HTMLElement>("[data-glide-item]");
		if (item && container.contains(item)) show(item);
	});
	container.addEventListener("pointerleave", hide);
	container.addEventListener("focusin", (e) => {
		const t = e.target as Element;
		if (!t.matches(":focus-visible")) return;
		const item = t.closest<HTMLElement>("[data-glide-item]");
		if (item) show(item);
	});
	container.addEventListener("focusout", hide);
}

document.querySelectorAll<HTMLElement>("[data-glide]").forEach(setupGlide);
