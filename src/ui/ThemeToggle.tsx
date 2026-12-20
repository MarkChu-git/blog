import { useEffect, useState, type ReactElement } from "react";
import * as stylex from "@stylexjs/stylex";
import { colorVars, radiusVars } from "@astryxdesign/core/theme/tokens.stylex";
import { nextThemeMode, type ThemeMode } from "./theme-mode";

const styles = stylex.create({
	button: {
		display: "inline-flex",
		alignItems: "center",
		justifyContent: "center",
		width: "2rem",
		height: "2rem",
		padding: 0,
		borderWidth: 0,
		borderRadius: radiusVars["--radius-element"],
		backgroundColor: {
			default: "transparent",
			":hover": colorVars["--color-background-muted"],
		},
		color: {
			default: colorVars["--color-text-disabled"],
			":hover": colorVars["--color-text-primary"],
		},
		cursor: "pointer",
		transitionProperty: "color, background-color",
		transitionDuration: "120ms",
		outlineOffset: "2px",
	},
});

const icons: Record<ThemeMode, ReactElement> = {
	light: (
		<>
			<circle cx="12" cy="12" r="4" />
			<path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M4.93 19.07l1.41-1.41M17.66 6.34l1.41-1.41" />
		</>
	),
	dark: <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z" />,
	system: (
		<>
			<rect x="3" y="4" width="18" height="12" rx="2" />
			<path d="M8 20h8M12 16v4" />
		</>
	),
};

const labels: Record<ThemeMode, string> = {
	light: "Light",
	dark: "Dark",
	system: "Auto",
};

/** One button that cycles Auto -> Light -> Dark. The mode itself lives in SiteShell. */
export function ThemeToggle({
	mode,
	onChange,
}: {
	mode: ThemeMode;
	onChange: (mode: ThemeMode) => void;
}) {
	// Avoid a hydration mismatch: show the real mode only after mount.
	const [mounted, setMounted] = useState(false);
	useEffect(() => setMounted(true), []);
	const shown = mounted ? mode : "system";
	return (
		<button
			type="button"
			{...stylex.props(styles.button)}
			aria-label={`Theme: ${labels[shown]}. Switch to ${labels[nextThemeMode(shown)]}.`}
			title={`Theme: ${labels[shown]}`}
			onClick={() => onChange(nextThemeMode(shown))}
		>
			<svg
				width="16"
				height="16"
				viewBox="0 0 24 24"
				fill="none"
				stroke="currentColor"
				strokeWidth="2"
				strokeLinecap="round"
				strokeLinejoin="round"
				aria-hidden="true"
			>
				{icons[shown]}
			</svg>
		</button>
	);
}
