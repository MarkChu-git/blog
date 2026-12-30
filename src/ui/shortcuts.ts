/** The reader's choice to have the single-key shortcuts (WCAG 2.1.4). ShortcutSheet.tsx lists them. */
export const SHORTCUTS_KEY = "shortcuts";

export function shortcutsEnabled(): boolean {
	try {
		return localStorage.getItem(SHORTCUTS_KEY) !== "off";
	} catch {
		return true;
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
