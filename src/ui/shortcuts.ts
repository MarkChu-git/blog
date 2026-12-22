import type { ShellStrings } from "../i18n/shell";

/** What the single-key shortcuts are, and the reader's choice to have them (WCAG 2.1.4). */
const KEY = "shortcuts";

export const SHORTCUTS: { keys: string[]; name: keyof ShellStrings["sheet"]["keys"] }[] = [
	{ keys: ["mod+k", "/"], name: "search" },
	{ keys: ["j", "k"], name: "step" },
	{ keys: ["enter"], name: "open" },
	{ keys: ["t"], name: "theme" },
	{ keys: ["?"], name: "help" },
];

export function shortcutsEnabled(): boolean {
	try {
		return localStorage.getItem(KEY) !== "off";
	} catch {
		return true;
	}
}

export function setShortcutsEnabled(on: boolean): void {
	try {
		if (on) {
			localStorage.removeItem(KEY);
		} else {
			localStorage.setItem(KEY, "off");
		}
	} catch {
		// Storage is blocked: the choice lasts for this page only.
	}
}

/** True when the key belongs to something else: a field, a menu, an open dialog. */
export function isTyping(target: EventTarget | null): boolean {
	return (
		target instanceof Element &&
		target.closest(
			"input, textarea, select, [contenteditable]:not([contenteditable='false']), [role='combobox'], [role='listbox'], [role='menu'], dialog",
		) !== null
	);
}

/** The text after a key press, for a field that is not there yet; null for a key that is not ours. */
export function typeInto(text: string, key: string): string | null {
	if (key === "Backspace") {
		return text.slice(0, -1);
	}
	if (key === "Enter" || key === "Escape") {
		return text;
	}
	return key.length === 1 ? text + key : null;
}

/** Moves focus to the next (1) or previous (-1) row of the page's lists; false without any. */
export function stepRow(direction: 1 | -1): boolean {
	const links = [...document.querySelectorAll<HTMLElement>("[data-glide-item]")].flatMap((row) => {
		const link = row.querySelector<HTMLElement>("a[href]");
		return link ? [link] : [];
	});
	if (links.length === 0) {
		return false;
	}
	const row = document.activeElement?.closest("[data-glide-item]");
	const current = links.findIndex((link) => row?.contains(link));
	// From nowhere, start with the first row that is on screen.
	const visible = links.findIndex((link) => link.getBoundingClientRect().top >= 0);
	const index = current === -1 ? Math.max(0, visible) : current + direction;
	const link = links[Math.min(links.length - 1, Math.max(0, index))];
	link.focus({ preventScroll: true });
	link.scrollIntoView({ block: "center" });
	return true;
}
