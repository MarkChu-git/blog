/**
 * The theme button (src/features/theme-switch/ThemeToggle.tsx): the choice, what the button is
 * called, the circle.
 */
import { currentThemeMode, nextThemeMode, writeThemeCookie, type ThemeMode } from "./theme-mode";

const button = () => document.querySelector<HTMLElement>("[data-theme-toggle]");

/** Calls the button what it now is. */
export function nameThemeButton() {
	const toggle = button();
	const icon = toggle?.querySelector<SVGElement>(`[data-theme-icon="${currentThemeMode()}"]`);
	if (toggle && icon) {
		toggle.setAttribute("aria-label", icon.dataset.label ?? "");
		toggle.title = icon.dataset.title ?? "";
	}
}

export function setThemeMode(mode: ThemeMode) {
	writeThemeCookie(mode);
	const { dataset } = document.documentElement;
	if (mode === "system") {
		delete dataset.theme;
	} else {
		dataset.theme = mode;
	}
	nameThemeButton();
}

/**
 * Moves on to the next theme, which grows out of the button as a circle (View Transitions API).
 * Without the API or with reduced motion the switch is instant.
 */
export function toggleTheme(set: (mode: ThemeMode) => void = setThemeMode) {
	const next = nextThemeMode(currentThemeMode());
	const rect = button()?.getBoundingClientRect();
	const reduce = globalThis.matchMedia("(prefers-reduced-motion: reduce)").matches;
	if (!rect || !("startViewTransition" in document) || reduce) {
		set(next);
		return;
	}
	const x = rect.left + rect.width / 2;
	const y = rect.top + rect.height / 2;
	const radius = Math.hypot(
		Math.max(x, window.innerWidth - x),
		Math.max(y, window.innerHeight - y),
	);
	const root = document.documentElement;
	root.dataset.themeVt = "";
	const transition = document.startViewTransition(() => {
		set(next);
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
}
