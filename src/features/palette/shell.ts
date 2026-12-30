/**
 * What the frame of the page does (src/layouts/SiteShell.tsx): the theme button, the keyboard
 * shortcuts, and the palette and the list of shortcuts, which are React and are only loaded when
 * asked for.
 *
 * The clicks are listened for on the document, so the tray can keep a first tap to itself (tray.ts)
 * and nothing depends on when an element arrives.
 */
import { toLocale } from "../../i18n/locale";
import { CHANGED } from "../../scripts/page";
import { nameThemeButton, setThemeMode, toggleTheme } from "../theme-switch/theme";
import type { ThemeMode } from "../theme-switch/theme-mode";
import type { CommandMenuProps } from "./CommandMenu";
import { isTyping, shortcutsEnabled, typeInto } from "./shortcuts";
import type { ShortcutSheetProps } from "./ShortcutSheet";

const locale = toLocale(document.documentElement.lang);

const importPalette = async () => {
	const [{ overlay }, { default: CommandMenu }] = await Promise.all([
		import("./overlay"),
		import("./CommandMenu"),
	]);
	return overlay(CommandMenu);
};

const importSheet = async () => {
	const [{ overlay }, { ShortcutSheet }] = await Promise.all([
		import("./overlay"),
		import("./ShortcutSheet"),
	]);
	return overlay(ShortcutSheet);
};

/* The palette ------------------------------------------------------- */

let palette: ((props: CommandMenuProps) => void) | null = null;
let isLoading = false;
let isOpen = false;
/** What was typed after ⌘K but before the palette could take it; null once it can. */
let typed: string | null = "";

/** The pages the palette offers: those in the masthead. */
const menu = [...document.querySelectorAll<HTMLAnchorElement>("[data-menu-item]")].map((a) => ({
	label: a.textContent,
	url: a.getAttribute("href") ?? "",
}));
const otherHref = () =>
	document.querySelector("[data-other-language]")?.getAttribute("href") ?? undefined;

function takeTyped() {
	const text = typed ?? "";
	typed = null;
	return text;
}

function changeTheme(mode: ThemeMode) {
	setThemeMode(mode);
	// Both stay in the page once they have been opened, and their own theme providers would
	// otherwise put the old one back.
	drawPalette();
	drawSheet();
}

function drawPalette() {
	palette?.({
		locale,
		otherHref: otherHref(),
		menu,
		isOpen,
		takeTyped,
		onOpenChange: setOpen,
		onModeChange: changeTheme,
	});
}

function setOpen(next: boolean) {
	isOpen = next;
	if (!next && typed !== null) {
		typed = "";
	}
	drawPalette();
}

/** A failed load closes the palette and, online, falls back to /search; the next ⌘K tries again. */
async function loadPalette() {
	if (isLoading || palette) {
		return;
	}
	isLoading = true;
	try {
		palette = await importPalette();
		drawPalette();
	} catch {
		// Only send the visitor to /search if they are still waiting for the palette.
		const stillWanted = isOpen;
		const query = typed?.trim();
		setOpen(false);
		if (stillWanted && navigator.onLine) {
			// Its key is a link too.
			const search = document.querySelector("[data-search]")?.getAttribute("href") ?? "/search";
			location.assign(query ? `${search}?q=${encodeURIComponent(query)}` : search);
		}
	} finally {
		isLoading = false;
	}
}

function openPalette() {
	setOpen(true);
	void loadPalette();
}

/** Fetches the palette when it looks as if it will be asked for. If that fails, asking tries again. */
async function expectPalette() {
	try {
		await importPalette();
	} catch {
		// Nobody has asked for it yet.
	}
}
for (const type of ["pointerover", "pointerdown", "focusin"]) {
	document.addEventListener(
		type,
		(e) => {
			if ((e.target as Element).closest("[data-search]")) {
				void expectPalette();
			}
		},
		{ passive: true },
	);
}

/* The list of shortcuts --------------------------------------------- */

let sheet: ((props: ShortcutSheetProps) => void) | null = null;
let isSheetOpen = false;

function drawSheet() {
	sheet?.({
		locale,
		isOpen: isSheetOpen,
		onClose: () => {
			setSheetOpen(false);
		},
	});
}

function setSheetOpen(next: boolean) {
	isSheetOpen = next;
	drawSheet();
}

async function openSheet() {
	try {
		sheet ??= await importSheet();
		setSheetOpen(true);
	} catch {
		// Not to be had right now; the next press tries again.
	}
}

/* Keys and clicks --------------------------------------------------- */

/** Runs a single-key shortcut; false when the key is not one, or has nothing to act on. */
function runShortcut(key: string): boolean {
	switch (key) {
		case "/": {
			openPalette();
			return true;
		}
		case "?": {
			void openSheet();
			return true;
		}
		case "t": {
			toggleTheme(changeTheme);
			return true;
		}
		case "j":
		case "k": {
			if (!document.querySelector("[data-glide-item] a[href]")) {
				return false;
			}
			void import("./step-row").then(({ stepRow }) => stepRow(key === "j" ? 1 : -1));
			return true;
		}
		default: {
			return false;
		}
	}
}

document.addEventListener("keydown", (e) => {
	// The first half of ⌘K.
	if (e.key === "Meta" || e.key === "Control") {
		void expectPalette();
		return;
	}
	if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
		e.preventDefault();
		if (isOpen) {
			setOpen(false);
		} else {
			openPalette();
		}
		return;
	}
	if (e.metaKey || e.ctrlKey || e.altKey) {
		return;
	}
	// The palette is on its way: keep the keys for it instead of losing them or running them as
	// shortcuts.
	if (isOpen && typed !== null) {
		const next = typeInto(typed, e.key);
		if (next !== null) {
			e.preventDefault();
			typed = next;
		}
		if (e.key === "Escape") {
			setOpen(false);
		}
		return;
	}
	if (!isTyping(e.target) && shortcutsEnabled() && runShortcut(e.key)) {
		e.preventDefault();
	}
});

document.addEventListener("click", (e) => {
	const target = e.target as Element;
	if (target.closest("[data-theme-toggle]")) {
		toggleTheme(changeTheme);
	} else if (target.closest("[data-shortcuts]")) {
		void openSheet();
	} else if (
		target.closest("[data-search]") &&
		!(e.defaultPrevented || e.metaKey || e.ctrlKey || e.shiftKey)
	) {
		// Without this script, or with a modifier, the link goes to /search.
		e.preventDefault();
		openPalette();
	}
});

// Whatever lay over the last page says nothing about this one.
document.addEventListener(CHANGED, () => {
	if (isOpen) {
		setOpen(false);
	}
	if (isSheetOpen) {
		setSheetOpen(false);
	}
	drawPalette();
});

nameThemeButton();
