import { colorVars, radiusVars } from "@astryxdesign/core/theme/tokens.stylex";
import * as stylex from "@stylexjs/stylex";
import { useEffect, useState, type MouseEvent, type ReactElement } from "react";
import { flushSync } from "react-dom";

import { DEFAULT_LOCALE, type Locale } from "../i18n/locale";
import { shellStrings } from "../i18n/shell";
import { nextThemeMode, type ThemeMode } from "./theme-mode";

const styles = stylex.create({
	button: {
		display: "inline-flex",
		alignItems: "center",
		justifyContent: "center",
		flexShrink: 0,
		width: { default: "1.75rem", "@media (min-width: 640px)": "2rem" },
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

/** One button that cycles Auto -> Light -> Dark. The mode itself lives in SiteShell. */
export function ThemeToggle({
	locale = DEFAULT_LOCALE,
	mode,
	onChange,
}: {
	locale?: Locale;
	mode: ThemeMode;
	onChange: (mode: ThemeMode) => void;
}) {
	const t = shellStrings[locale];
	// Avoid a hydration mismatch: show the real mode only after mount.
	const [mounted, setMounted] = useState(false);
	useEffect(() => {
		setMounted(true);
	}, []);
	const shown = mounted ? mode : "system";

	// The new theme grows out of the button as a circle (View Transitions API).
	// Falls back to an instant switch without the API or with reduced motion.
	const toggle = (e: MouseEvent<HTMLButtonElement>) => {
		const next = nextThemeMode(shown);
		const reduce = globalThis.matchMedia("(prefers-reduced-motion: reduce)").matches;
		if (!("startViewTransition" in document) || reduce) {
			onChange(next);
			return;
		}
		const rect = e.currentTarget.getBoundingClientRect();
		const x = rect.left + rect.width / 2;
		const y = rect.top + rect.height / 2;
		const radius = Math.hypot(
			Math.max(x, window.innerWidth - x),
			Math.max(y, window.innerHeight - y),
		);
		const root = document.documentElement;
		root.dataset.themeVt = "";
		const transition = document.startViewTransition(() => {
			flushSync(() => {
				onChange(next);
			});
		});
		// `ready` rejects when the transition is skipped (a second click, a hidden tab). That is
		// expected: the circle is simply not played.
		transition.ready
			.then(() => {
				root.animate(
					{ clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${radius}px at ${x}px ${y}px)`] },
					{
						duration: 600,
						easing: "cubic-bezier(0.16, 1, 0.3, 1)",
						pseudoElement: "::view-transition-new(root)",
					},
				);
			})
			.catch(() => {
				delete root.dataset.themeVt;
			});
		void transition.finished.finally(() => {
			delete root.dataset.themeVt;
		});
	};
	return (
		<button
			type="button"
			data-theme-toggle=""
			{...stylex.props(styles.button)}
			aria-label={t.themeButton(t.theme[shown], t.theme[nextThemeMode(shown)])}
			title={t.themeNow(t.theme[shown])}
			onClick={toggle}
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
