import { colorVars, radiusVars } from "@astryxdesign/core/theme/tokens.stylex";
import * as stylex from "@stylexjs/stylex";
import type { ReactElement } from "react";

import { DEFAULT_LOCALE, type Locale } from "../../i18n/locale";
import { shellStrings } from "../../i18n/shell";
import { nextThemeMode, THEME_MODES, type ThemeMode } from "./theme-mode";

const styles = stylex.create({
	button: {
		display: "inline-flex",
		alignItems: "center",
		justifyContent: "center",
		flexShrink: 0,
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
		transform: { default: "none", ":active": "scale(0.92)" },
		transitionProperty: "color, background-color, transform",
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

/**
 * One button that cycles Auto -> Light -> Dark. It is sent with all three icons, each with what the
 * button is called while it shows; `<html data-theme>` decides which one that is (theme-switch.css,
 * at the top) and src/features/theme-switch/theme.ts does the rest.
 */
export function ThemeToggle({ locale = DEFAULT_LOCALE }: { locale?: Locale }) {
	const t = shellStrings[locale];
	const label = (mode: ThemeMode) => t.themeButton(t.theme[mode], t.theme[nextThemeMode(mode)]);
	return (
		<button
			type="button"
			data-theme-toggle=""
			{...stylex.props(styles.button)}
			aria-label={label("system")}
			title={t.themeNow(t.theme.system)}
		>
			{THEME_MODES.map((mode) => (
				<svg
					key={mode}
					data-theme-icon={mode}
					data-label={label(mode)}
					data-title={t.themeNow(t.theme[mode])}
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
					{icons[mode]}
				</svg>
			))}
		</button>
	);
}
