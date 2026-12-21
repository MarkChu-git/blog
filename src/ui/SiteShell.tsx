import { Link } from "@astryxdesign/core/Link";
import { Text } from "@astryxdesign/core/Text";
import { Theme } from "@astryxdesign/core/theme";
import { colorVars, spacingVars } from "@astryxdesign/core/theme/tokens.stylex";
import * as stylex from "@stylexjs/stylex";
import {
	useCallback,
	useEffect,
	useRef,
	useState,
	type ComponentType,
	type ReactNode,
} from "react";

import type { CommandMenuProps } from "./CommandMenu";
import { Masthead, type NavItem } from "./Masthead";
import { readThemeCookie, writeThemeCookie, type ThemeMode } from "./theme-mode";
import { linearTheme } from "./theme/linear";

export type { NavItem } from "./Masthead";

type PaletteComponent = ComponentType<CommandMenuProps>;

// A dynamic import() cannot sit inside a component (React Compiler rejects it), and a function
// of its own keeps each call a fresh attempt.
const importPalette = () => import("./CommandMenu");

export interface SiteShellProps {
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
		color: colorVars["--color-text-primary"],
	},
	// isolation: lets decorative backdrops sit at z-index -1 behind the content.
	main: { flexGrow: 1, position: "relative", isolation: "isolate" },
	footer: {
		display: "flex",
		flexWrap: "wrap",
		alignItems: "center",
		justifyContent: "space-between",
		gap: spacingVars["--spacing-4"],
		maxWidth: "1200px",
		marginInline: "auto",
		boxSizing: "border-box",
		width: "100%",
		paddingBlock: spacingVars["--spacing-8"],
		paddingInline: spacingVars["--spacing-6"],
		marginTop: `calc(${spacingVars["--spacing-12"]} + ${spacingVars["--spacing-4"]})`,
	},
	footerLine: {
		display: "flex",
		flexWrap: "wrap",
		alignItems: "center",
		gap: spacingVars["--spacing-4"],
	},
});

export default function SiteShell({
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
	const loading = useRef(false);
	const loaded = useRef(false);
	// Mirrors `paletteOpen` for the callback below, which outlives the render that created it.
	const wantsOpen = useRef(false);

	const setOpen = useCallback((next: boolean) => {
		wantsOpen.current = next;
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
			setOpen(false);
			if (stillWanted && navigator.onLine) {
				location.assign("/search");
			}
		}
	}, [setOpen]);

	const openPalette = () => {
		void loadPalette();
		setOpen(true);
	};

	useEffect(() => {
		const onKey = (e: KeyboardEvent) => {
			if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
				e.preventDefault();
				void loadPalette();
				setOpen(!wantsOpen.current);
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
		<Theme theme={linearTheme} mode={mode}>
			<div {...stylex.props(styles.page)}>
				<Masthead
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
				<footer {...stylex.props(styles.footer)}>
					<Text size="sm" color="secondary">
						&copy; {year} {siteTitle}
					</Text>
					<div {...stylex.props(styles.footerLine)}>
						<Link href="/rss.xml" color="secondary" size="sm">
							RSS
						</Link>
						<Link href="/archive" color="secondary" size="sm">
							Archive
						</Link>
						{credit ? (
							<Link href={credit.href} color="secondary" size="sm" isExternalLink>
								{credit.label}
							</Link>
						) : null}
					</div>
				</footer>
			</div>
			{Palette ? (
				<Palette
					isOpen={paletteOpen}
					onOpenChange={setOpen}
					menu={menu}
					onModeChange={onModeChange}
				/>
			) : null}
		</Theme>
	);
}
