import { Link } from "@astryxdesign/core/Link";
import { Text } from "@astryxdesign/core/Text";
import { Theme } from "@astryxdesign/core/theme";
import { colorVars, spacingVars } from "@astryxdesign/core/theme/tokens.stylex";
import * as stylex from "@stylexjs/stylex";
import { lazy, Suspense, useEffect, useState, type ReactNode } from "react";

import { Masthead, type NavItem } from "./Masthead";
import { readThemeCookie, writeThemeCookie, type ThemeMode } from "./theme-mode";
import { linearTheme } from "./theme/linear";

export type { NavItem } from "./Masthead";

// Loaded on first ⌘K / click, not with the page.
const CommandMenu = lazy(() => import("./CommandMenu"));

export interface SiteShellProps {
	siteTitle: string;
	logo?: { url: string; alt: string } | null;
	menu: NavItem[];
	/** Current pathname, used to mark the active nav item. */
	pathname: string;
	isLoggedIn: boolean;
	year: number;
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
	children,
}: SiteShellProps) {
	// The inline script in <head> has already applied the stored choice to
	// <html data-theme>. Start from that same choice so <Theme> does not undo it.
	const [mode, setMode] = useState<ThemeMode>(readThemeCookie);

	const [paletteOpen, setPaletteOpen] = useState(false);
	const [paletteWanted, setPaletteWanted] = useState(false);
	const openPalette = () => {
		setPaletteWanted(true);
		setPaletteOpen(true);
	};

	useEffect(() => {
		const onKey = (e: KeyboardEvent) => {
			if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
				e.preventDefault();
				setPaletteWanted(true);
				setPaletteOpen((open) => !open);
			}
		};
		document.addEventListener("keydown", onKey);
		return () => {
			document.removeEventListener("keydown", onKey);
		};
	}, []);

	const onModeChange = (next: ThemeMode) => {
		writeThemeCookie(next);
		setMode(next);
	};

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
						<Link href="https://emdashcms.com" color="secondary" size="sm" isExternalLink>
							Built with EmDash
						</Link>
					</div>
				</footer>
			</div>
			{paletteWanted ? (
				<Suspense fallback={null}>
					<CommandMenu
						isOpen={paletteOpen}
						onOpenChange={setPaletteOpen}
						menu={menu}
						onModeChange={onModeChange}
					/>
				</Suspense>
			) : null}
		</Theme>
	);
}
