import { Theme } from "@astryxdesign/core/theme";
import { colorVars } from "@astryxdesign/core/theme/tokens.stylex";
import * as stylex from "@stylexjs/stylex";
import {
	useCallback,
	useEffect,
	useRef,
	useState,
	type ComponentType,
	type ReactNode,
} from "react";

import { DEFAULT_LOCALE, localePath, type Locale } from "../i18n/locale";
import type { CommandMenuProps } from "./CommandMenu";
import { Footer } from "./Footer";
import { Masthead, type NavItem } from "./Masthead";
import { isTyping, shortcutsEnabled, stepRow, typeInto } from "./shortcuts";
import { ShortcutSheet } from "./ShortcutSheet";
import { readThemeCookie, writeThemeCookie, type ThemeMode } from "./theme-mode";
import { catTheme } from "./theme/cat";

export type { NavItem } from "./Masthead";

type PaletteComponent = ComponentType<CommandMenuProps>;

// A dynamic import() cannot sit inside a component (React Compiler rejects it), and a function
// of its own keeps each call a fresh attempt.
const importPalette = () => import("./CommandMenu");

export interface SiteShellProps {
	locale?: Locale;
	/** This page, or the nearest thing to it, in the other language. */
	otherHref?: string;
	siteTitle: string;
	logo?: { url: string; alt: string } | null;
	menu: NavItem[];
	/** Current pathname, used to mark the active nav item. */
	pathname: string;
	isLoggedIn: boolean;
	year: number;
	/** Footer link ("Built with ..."); omit for none. */
	credit?: { label: string; href: string } | null;
	children?: ReactNode;
}

const styles = stylex.create({
	page: {
		display: "flex",
		flexDirection: "column",
		minHeight: "100dvh",
		backgroundColor: colorVars["--color-background-body"],
		// A little cool light from above.
		backgroundImage:
			"radial-gradient(70rem 34rem at 50% -12rem, light-dark(#8a8cb82e, #8a8cb83d), transparent)",
		backgroundRepeat: "no-repeat",
		color: colorVars["--color-text-primary"],
	},
	main: { flexGrow: 1, paddingBlockEnd: { default: "3rem", "@media (min-width: 800px)": "4rem" } },
});

export default function SiteShell({
	locale = DEFAULT_LOCALE,
	otherHref,
	siteTitle,
	logo,
	menu,
	pathname,
	isLoggedIn,
	year,
	credit,
	children,
}: SiteShellProps) {
	// The inline script in <head> has already applied the stored choice to
	// <html data-theme>. Start from that same choice so <Theme> does not undo it.
	const [mode, setMode] = useState<ThemeMode>(readThemeCookie);

	// The palette is a separate chunk, loaded on the first ⌘K or click rather than with the page.
	// It is held in state instead of behind React.lazy: lazy caches a rejection for good, so one
	// failed load (offline, or a deploy replaced the chunk under an open tab) would leave the
	// palette dead until a reload, and a rejected lazy import unmounts the whole tree. Here a
	// failure only closes the palette; online it falls back to /search, and the next ⌘K retries.
	const [palette, setPalette] = useState<PaletteComponent | null>(null);
	const [paletteOpen, setPaletteOpen] = useState(false);
	const [sheetOpen, setSheetOpen] = useState(false);
	const loading = useRef(false);
	const loaded = useRef(false);
	// Mirrors `paletteOpen` for the callback below, which outlives the render that created it.
	const wantsOpen = useRef(false);
	// What was typed after ⌘K but before the palette could take it; null once it can.
	const typed = useRef<string | null>("");

	const setOpen = useCallback((next: boolean) => {
		wantsOpen.current = next;
		if (!next && typed.current !== null) {
			typed.current = "";
		}
		setPaletteOpen(next);
	}, []);

	const loadPalette = useCallback(async () => {
		if (loading.current || loaded.current) {
			return;
		}
		loading.current = true;
		try {
			const module_ = await importPalette();
			loaded.current = true;
			loading.current = false;
			setPalette(() => module_.default);
		} catch {
			loading.current = false;
			// Only send the visitor to /search if they are still waiting for the palette.
			const stillWanted = wantsOpen.current;
			const query = typed.current?.trim();
			setOpen(false);
			if (stillWanted && navigator.onLine) {
				const search = localePath(locale, "/search");
				location.assign(query ? `${search}?q=${encodeURIComponent(query)}` : search);
			}
		}
	}, [locale, setOpen]);

	const takeTyped = () => {
		const text = typed.current ?? "";
		typed.current = null;
		return text;
	};

	const openPalette = () => {
		void loadPalette();
		setOpen(true);
	};

	useEffect(() => {
		/** Runs a single-key shortcut; false when the key is not one, or has nothing to act on. */
		const runShortcut = (key: string): boolean => {
			switch (key) {
				case "/": {
					void loadPalette();
					setOpen(true);
					return true;
				}
				case "?": {
					setSheetOpen(true);
					return true;
				}
				case "t": {
					// Through the button, so the new theme grows out of it as it does on a click.
					document.querySelector<HTMLElement>("[data-theme-toggle]")?.click();
					return true;
				}
				case "j":
				case "k": {
					return stepRow(key === "j" ? 1 : -1);
				}
				default: {
					return false;
				}
			}
		};
		const onKey = (e: KeyboardEvent) => {
			if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
				e.preventDefault();
				void loadPalette();
				setOpen(!wantsOpen.current);
				return;
			}
			if (e.metaKey || e.ctrlKey || e.altKey) {
				return;
			}
			// The palette is on its way: keep the keys for it instead of losing them or running them
			// as shortcuts.
			if (wantsOpen.current && typed.current !== null) {
				const next = typeInto(typed.current, e.key);
				if (next !== null) {
					e.preventDefault();
					typed.current = next;
				}
				if (e.key === "Escape") {
					setOpen(false);
				}
				return;
			}
			if (!isTyping(e.target) && shortcutsEnabled() && runShortcut(e.key)) {
				e.preventDefault();
			}
		};
		document.addEventListener("keydown", onKey);
		return () => {
			document.removeEventListener("keydown", onKey);
		};
	}, [loadPalette, setOpen]);

	const onModeChange = (next: ThemeMode) => {
		writeThemeCookie(next);
		setMode(next);
	};

	const Palette = palette;

	return (
		<Theme theme={catTheme} mode={mode}>
			<div {...stylex.props(styles.page)}>
				<Masthead
					locale={locale}
					otherHref={otherHref}
					siteTitle={siteTitle}
					logo={logo}
					menu={menu}
					pathname={pathname}
					isLoggedIn={isLoggedIn}
					mode={mode}
					onModeChange={onModeChange}
					onSearch={openPalette}
				/>
				<main {...stylex.props(styles.main)}>{children}</main>
				<Footer
					locale={locale}
					siteTitle={siteTitle}
					year={year}
					credit={credit}
					onShortcuts={() => {
						setSheetOpen(true);
					}}
				/>
			</div>
			<ShortcutSheet
				locale={locale}
				isOpen={sheetOpen}
				onClose={() => {
					setSheetOpen(false);
				}}
			/>
			{Palette ? (
				<Palette
					locale={locale}
					otherHref={otherHref}
					isOpen={paletteOpen}
					onOpenChange={setOpen}
					menu={menu}
					onModeChange={onModeChange}
					takeTyped={takeTyped}
				/>
			) : null}
		</Theme>
	);
}
