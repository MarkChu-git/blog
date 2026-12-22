/**
 * The masthead's tray (src/ui/Masthead.tsx) draws in to the cat and the key you are on while you
 * read on. Scrolling up, the pointer, a tap or the keyboard opens it.
 *
 * At rest the stylesheet lays it out, open or drawn in (`data-tucked`). On the way from one to the
 * other (`data-flight`) nothing is laid out: it is measured once in both places and stays laid out
 * open, while CSS transitions slide its parts, all of them on the compositor. So a busy page cannot
 * make it stutter, and turning round half way is the browser's work.
 */

/** How far a scroll has to go in one direction before it counts as meant. */
const MEANT = 24;
/** The tray never draws in above this line. */
const TOP = 160;

const reduceMotion = globalThis.matchMedia("(prefers-reduced-motion: reduce)");

const wrap = (className: string, child?: Node) => {
	const el = document.createElement("div");
	el.className = className;
	if (child) {
		el.appendChild(child);
	}
	return el;
};

/** The panel of the tray without what is in it. */
function emptyCopy(card: HTMLElement) {
	const shell = card.cloneNode() as HTMLElement;
	shell.removeAttribute("id");
	return shell;
}

/**
 * The glass itself, in one piece: two halves would each blur what the other has already drawn. It
 * stays where it is, and two windows, one in the other, slide over it and cut off its ends.
 */
function makeGlass(tray: HTMLElement, card: HTMLElement) {
	const glass = wrap(`${tray.className} tray-glass`, emptyCopy(card));
	glass.style.viewTransitionName = "none";
	const pane = wrap("tray-pane", wrap("tray-window", wrap("tray-window", glass)));
	pane.setAttribute("aria-hidden", "true");
	return pane;
}

/** The border and the shadow of one end: an empty copy of the tray in a box that shows half of it. */
function makeEnd(tray: HTMLElement, card: HTMLElement) {
	const shell = emptyCopy(card);
	shell.appendChild(document.createElement("span")).className = "edge-light";
	const end = wrap(`${tray.className} tray-end`, shell);
	end.style.viewTransitionName = "none";
	const half = wrap("tray-half", wrap("tray-depth", end));
	half.setAttribute("aria-hidden", "true");
	return { half, shell };
}

function setupTray(tray: HTMLElement) {
	const card = tray.querySelector<HTMLElement>(".border-glow-card");
	if (!card) {
		return;
	}
	const { dataset } = tray;
	const parts = [...tray.querySelectorAll<HTMLElement>("[data-slides]")];
	tray.insertBefore(makeGlass(tray, card), card);
	const ends = [makeEnd(tray, card), makeEnd(tray, card)];
	for (const { half } of ends) {
		tray.insertBefore(half, card);
	}

	/** Where everything is, from the middle of the tray and without its scale. */
	const measure = () => {
		const { left, width } = tray.getBoundingClientRect();
		const scale = Number(getComputedStyle(tray).scale) || 1;
		const from = (x: number) => (x - left - width / 2) / scale;
		return {
			width: tray.offsetWidth,
			height: tray.offsetHeight,
			parts: [tray, ...parts].map((part) => {
				const box = part.getBoundingClientRect();
				return { left: from(box.left), right: from(box.right) };
			}),
		};
	};

	const land = () => {
		delete dataset.flight;
	};

	/** How wide the tray was, open and drawn in, when it was last measured. */
	let known: number[] = [];
	let isFlat = true;
	/** Measures the tray in both places, unless it is as it was, and tells its parts how far to go. */
	const prepare = () => {
		const isDrawn = "tucked" in dataset;
		if (known[Number(isDrawn)] === tray.offsetWidth) {
			return;
		}
		const here = measure();
		tray.toggleAttribute("data-tucked", !isDrawn);
		const there = measure();
		tray.toggleAttribute("data-tucked", isDrawn);
		const [open, drawn] = isDrawn ? [there, here] : [here, there];
		known = [open.width, drawn.width];
		isFlat = open.height === drawn.height;
		tray.style.setProperty("--spare", `${open.height - drawn.height}px`);
		for (const [i, { style }] of [tray, ...parts].entries()) {
			const slide = drawn.parts[i].right - open.parts[i].right;
			style.setProperty("--slide", `${slide}px`);
			style.setProperty("--cut", `${drawn.parts[i].left - open.parts[i].left - slide}px`);
		}
	};

	let isAway = false;
	let hasFocus = false;
	const update = () => {
		const isTucked = isAway && !hasFocus && !("open" in dataset);
		if (isTucked !== "tucked" in dataset) {
			if (!("flight" in dataset)) {
				prepare();
				// On two lines (a very narrow window, very large text) the parts would cross each other.
				if (isFlat && !reduceMotion.matches) {
					dataset.flight = "held";
					tray.getBoundingClientRect(); // The transitions start from here.
					dataset.flight = "go";
				}
			}
			tray.toggleAttribute("data-tucked", isTucked);
			// Called back before it had set off, so nothing will end.
			if ("flight" in dataset && card.getAnimations().length === 0) {
				land();
			}
		}
		// After the measuring, so that the light on the ends comes and goes with the one on the tray.
		for (const { shell } of ends) {
			shell.classList.toggle("sweep-active", "open" in dataset);
		}
	};
	tray.addEventListener("transitionend", (e) => {
		if (e.target === card && e.propertyName === "scale") {
			land();
		}
	});
	// A view transition takes its picture of the tray at rest: that is the one with a name.
	window.addEventListener("pageswap", land);

	// Beforehand, so that the first time it only has to go.
	const early = () => {
		if (!("flight" in dataset)) {
			prepare();
		}
	};
	if ("requestIdleCallback" in globalThis) {
		requestIdleCallback(early);
	} else {
		setTimeout(early, 300);
	}

	let turned = window.scrollY;
	let last = turned;
	window.addEventListener(
		"scroll",
		() => {
			const y = window.scrollY;
			// Measured from where the scroll last went the way that would change nothing.
			if (isAway ? y > last : y < last) {
				turned = y;
			}
			last = y;
			if (y < TOP || Math.abs(y - turned) > MEANT) {
				isAway = y >= TOP && y > turned;
				turned = y;
				update();
			}
		},
		{ passive: true },
	);

	// The attribute, not :hover: a tap would leave that on until the next one.
	tray.addEventListener("pointerenter", (e) => {
		if (e.pointerType === "mouse") {
			dataset.open = "";
			update();
		}
	});
	tray.addEventListener("pointerleave", () => {
		delete dataset.open;
		update();
	});
	tray.addEventListener("focusin", (e) => {
		hasFocus = (e.target as Element).matches(":focus-visible");
		update();
	});
	tray.addEventListener("focusout", (e) => {
		if (!tray.contains(e.relatedTarget as Node | null)) {
			hasFocus = false;
			update();
		}
	});

	// A finger cannot point first, so on a drawn-in tray the first tap only opens it.
	let isOpening = false;
	tray.addEventListener(
		"pointerdown",
		(e) => {
			isOpening = e.pointerType === "touch" && "tucked" in dataset;
		},
		{ passive: true },
	);
	tray.addEventListener(
		"click",
		(e) => {
			if (!isOpening) {
				land();
				return;
			}
			isOpening = false;
			e.preventDefault();
			e.stopPropagation();
			isAway = false;
			turned = window.scrollY;
			update();
		},
		{ capture: true },
	);
}

/**
 * Sliding a key (slide.ts) is fetched when a pointer first comes to the tray, not with every page.
 * A finger comes and presses at once, so its press is kept until the code is there.
 */
function awaitSlide(tray: HTMLElement) {
	let press: PointerEvent | null = null;
	const keep = (e: PointerEvent) => {
		press = e.type === "pointerdown" ? e : null;
	};
	tray.addEventListener("pointerdown", keep);
	tray.addEventListener("pointerup", keep);
	tray.addEventListener("pointercancel", keep);
	tray.addEventListener(
		"pointerenter",
		() => {
			import("./slide")
				.then(({ setupSlide }) => {
					setupSlide(tray, press);
				})
				.catch(() => null); // Offline, say: the keys are still links.
		},
		{ once: true },
	);
}

const tray = document.querySelector<HTMLElement>("[data-tray]");
if (tray) {
	setupTray(tray);
	awaitSlide(tray);
}
