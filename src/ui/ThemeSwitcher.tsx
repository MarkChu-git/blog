import { useEffect, useState } from "react";
import { SegmentedControl, SegmentedControlItem } from "@astryxdesign/core/SegmentedControl";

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

/** Light / Dark / Auto. The mode lives in SiteShell; this only reports changes. */
export function ThemeSwitcher({
	mode,
	onChange,
}: {
	mode: ThemeMode;
	onChange: (mode: ThemeMode) => void;
}) {
	// Avoid a hydration mismatch: show the real mode only after mount.
	const [mounted, setMounted] = useState(false);
	useEffect(() => setMounted(true), []);
	return (
		<SegmentedControl
			label="Theme"
			size="sm"
			value={mounted ? mode : "system"}
			onChange={(v: string) => onChange(v as ThemeMode)}
		>
			<SegmentedControlItem value="light" label="Light" />
			<SegmentedControlItem value="dark" label="Dark" />
			<SegmentedControlItem value="system" label="Auto" />
		</SegmentedControl>
	);
}
