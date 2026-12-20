export type ThemeMode = "light" | "dark" | "system";

const COOKIE = "theme";

export function readThemeCookie(): ThemeMode {
	if (typeof document === "undefined") return "system";
	const m = document.cookie.match(/(?:^|;\s*)theme=(light|dark|system)/);
	return (m?.[1] as ThemeMode | undefined) ?? "system";
}

export function writeThemeCookie(mode: ThemeMode) {
	document.cookie = `${COOKIE}=${mode}; path=/; max-age=31536000; samesite=lax`;
}

/** system -> light -> dark -> system */
export function nextThemeMode(mode: ThemeMode): ThemeMode {
	return mode === "system" ? "light" : mode === "light" ? "dark" : "system";
}
