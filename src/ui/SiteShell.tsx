import { useState, type ReactNode } from "react";
import * as stylex from "@stylexjs/stylex";
import { Theme } from "@astryxdesign/core/theme";
import { AppShell } from "@astryxdesign/core/AppShell";
import { TopNav, TopNavHeading, TopNavItem } from "@astryxdesign/core/TopNav";
import { Link } from "@astryxdesign/core/Link";
import { Text } from "@astryxdesign/core/Text";
import {
	colorVars,
	spacingVars,
} from "@astryxdesign/core/theme/tokens.stylex";
import { linearTheme } from "./theme/linear";
import {
	ThemeSwitcher,
	readThemeCookie,
	writeThemeCookie,
	type ThemeMode,
} from "./ThemeSwitcher";

export interface NavItem {
	label: string;
	url: string;
	target?: string;
}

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
	footer: {
		display: "flex",
		flexWrap: "wrap",
		alignItems: "center",
		justifyContent: "space-between",
		gap: spacingVars["--spacing-4"],
		maxWidth: "1200px",
		marginInline: "auto",
		paddingBlock: spacingVars["--spacing-8"],
		paddingInline: spacingVars["--spacing-6"],
		borderTopWidth: "1px",
		borderTopStyle: "solid",
		borderTopColor: colorVars["--color-border"],
		marginTop: `calc(${spacingVars["--spacing-12"]} + ${spacingVars["--spacing-4"]})`,
	},
	footerLine: {
		display: "flex",
		flexWrap: "wrap",
		alignItems: "center",
		gap: spacingVars["--spacing-3"],
	},
});

function isActive(pathname: string, url: string) {
	if (url === "/") return pathname === "/";
	return pathname === url || pathname.startsWith(`${url}/`);
}

const SearchIcon = () => (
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
		<circle cx="11" cy="11" r="8" />
		<line x1="21" y1="21" x2="16.65" y2="16.65" />
	</svg>
);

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

	const onModeChange = (next: ThemeMode) => {
		writeThemeCookie(next);
		setMode(next);
	};

	return (
		<Theme theme={linearTheme} mode={mode}>
			<AppShell
				height="auto"
				variant="wash"
				topNav={
					<TopNav
						label="Primary"
						heading={
							<TopNavHeading
								heading={logo ? undefined : siteTitle}
								headingHref="/"
								logo={
									logo ? <img src={logo.url} alt={logo.alt || siteTitle} height={24} /> : undefined
								}
								logoLabel={siteTitle}
							/>
						}
						startContent={menu.map((item) => (
							<TopNavItem
								key={item.url}
								label={item.label}
								href={item.url}
								target={item.target}
								isSelected={isActive(pathname, item.url)}
							/>
						))}
						endContent={
							<>
								<TopNavItem label="Search" href="/search" icon={<SearchIcon />} isIconOnly />
								{isLoggedIn && <TopNavItem label="Admin" href="/_emdash/admin" />}
							</>
						}
					/>
				}
			>
				{children}
				<footer {...stylex.props(styles.footer)}>
					<div {...stylex.props(styles.footerLine)}>
						<Text size="sm" color="secondary">
							&copy; {year} {siteTitle}
						</Text>
						<Link href="/rss.xml" color="secondary" size="sm">RSS</Link>
						<Link href="/archive" color="secondary" size="sm">Archive</Link>
						<Link href="https://emdashcms.com" color="secondary" size="sm" isExternalLink>
							Built with EmDash
						</Link>
					</div>
					<ThemeSwitcher mode={mode} onChange={onModeChange} />
				</footer>
			</AppShell>
		</Theme>
	);
}
