export type ThemeMode = "light" | "dark" | "system";

const COOKIE = "theme";

export function readThemeCookie(): ThemeMode {
	if (typeof document === "undefined") {
		return "system";
	}
	const m = /(?:^|;\s*)theme=(light|dark|system)(?=;|$)/u.exec(document.cookie);
	return (m?.[1] as ThemeMode | undefined) ?? "system";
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
