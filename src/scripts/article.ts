// Article niceties, progressive enhancement only: a copy button on code blocks
// and click-to-zoom on images. Both are no-ops on pages without them.

import { words } from "../i18n/scripts";

const reduce = () => globalThis.matchMedia("(prefers-reduced-motion: reduce)").matches;

// ---- Code: copy button -------------------------------------------------

function enhanceCode() {
	for (const block of document.querySelectorAll<HTMLElement>(".code-block")) {
		if (block.querySelector(".code-copy")) {
			continue;
		}
		const button = document.createElement("button");
		button.type = "button";
		button.className = "code-copy";
		button.textContent = words().copy;
		button.setAttribute("aria-label", words().copyCode);
		block.appendChild(button);
	}
}

async function copy(button: HTMLButtonElement, text: string) {
	try {
		await navigator.clipboard.writeText(text);
		button.textContent = words().copied;
		button.dataset.done = "";
	} catch {
		button.textContent = words().copyByHand;
		button.dataset.failed = "";
	}
	globalThis.setTimeout(() => {
		button.textContent = words().copy;
		delete button.dataset.done;
		delete button.dataset.failed;
	}, 1600);
}

document.addEventListener("click", (event) => {
	const target = event.target;
	if (!(target instanceof Element)) {
		return;
	}
	const button = target.closest<HTMLButtonElement>(".code-copy");
	if (!button) {
		return;
	}
	const code = button.closest(".code-block")?.querySelector("pre")?.textContent ?? "";
	void copy(button, code.replace(/\n$/u, ""));
});

// ---- Images: click to zoom ---------------------------------------------

const ZOOMABLE = ".prose img, .article-zoom img";
let overlay: HTMLDivElement | null = null;

function morph(update: () => void) {
	if (reduce() || !("startViewTransition" in document)) {
		update();
		return;
	}
	document.startViewTransition(update);
}

function closeZoom() {
	const current = overlay;
	if (!current) {
		return;
	}
	const origin = (current as HTMLDivElement & { origin?: HTMLImageElement }).origin;
	morph(() => {
		current.remove();
		if (origin) {
			origin.style.viewTransitionName = "zoom";
		}
		overlay = null;
	});
	// Clear the name after the transition so later navigations don't inherit it.
	globalThis.setTimeout(() => {
		if (origin) {
			origin.style.viewTransitionName = "";
		}
	}, 600);
}

function openZoom(img: HTMLImageElement) {
	if (overlay) {
		return;
	}
	const layer = document.createElement("div") as HTMLDivElement & { origin?: HTMLImageElement };
	layer.className = "zoom-layer";
	layer.setAttribute("role", "dialog");
	layer.setAttribute("aria-label", img.alt || words().image);
	layer.origin = img;
	const big = document.createElement("img");
	big.src = img.currentSrc || img.src;
	big.alt = img.alt;
	layer.appendChild(big);
	img.style.viewTransitionName = "zoom";
	morph(() => {
		img.style.viewTransitionName = "";
		big.style.viewTransitionName = "zoom";
		document.body.appendChild(layer);
		overlay = layer;
	});
	layer.addEventListener("click", closeZoom);
}

document.addEventListener("click", (event) => {
	const target = event.target;
	if (!(target instanceof HTMLImageElement) || !target.matches(ZOOMABLE)) {
		return;
	}
	if (target.closest("a, button")) {
		return;
	}
	openZoom(target);
});
document.addEventListener("keydown", (event) => {
	if (event.key === "Escape") {
		closeZoom();
	}
});

enhanceCode();
if (document.querySelector(".prose :is(video, .sound, .song, .embed)")) {
	void import("./blocks");
}
