export type ThemeMode = "light" | "dark" | "system";

export const THEME_MODES: ThemeMode[] = ["light", "dark", "system"];

const COOKIE = "theme";

/** What the page shows now. An inline script in `<head>` has put the stored choice there. */
export function currentThemeMode(): ThemeMode {
	const { theme } = document.documentElement.dataset;
	return theme === "light" || theme === "dark" ? theme : "system";
}

export function writeThemeCookie(mode: ThemeMode) {
	// The Cookie Store API is async and not yet universal; the theme cookie must be written synchronously.
	// oxlint-disable-next-line unicorn/no-document-cookie
	document.cookie = `${COOKIE}=${mode}; path=/; max-age=31536000; samesite=lax`;
}

/** System -> light -> dark -> system */
export function nextThemeMode(mode: ThemeMode): ThemeMode {
	return mode === "system" ? "light" : mode === "light" ? "dark" : "system";
}
