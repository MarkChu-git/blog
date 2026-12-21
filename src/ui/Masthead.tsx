import { Avatar } from "@astryxdesign/core/Avatar";
import { Kbd } from "@astryxdesign/core/Kbd";
import { colorVars, radiusVars, spacingVars } from "@astryxdesign/core/theme/tokens.stylex";
import * as stylex from "@stylexjs/stylex";

import { Cat } from "./Cat";
import type { ThemeMode } from "./theme-mode";
import { ThemeToggle } from "./ThemeToggle";

export interface NavItem {
	label: string;
	url: string;
	target?: string;
}

const TABLET = "@media (min-width: 640px)";
const DESKTOP = "@media (min-width: 900px)";

const styles = stylex.create({
	// Glass with a hairline under it. On a phone it is two rows, too much to keep on screen.
	glass: {
		position: { default: "relative", [TABLET]: "sticky" },
		top: 0,
		zIndex: 10,
		backgroundColor: `color-mix(in srgb, ${colorVars["--color-background-body"]} 86%, transparent)`,
		backdropFilter: "blur(16px) saturate(1.6)",
		borderBlockEndWidth: "1px",
		borderBlockEndStyle: "solid",
		borderBlockEndColor: colorVars["--color-border"],
		viewTransitionName: "masthead",
	},
	bar: {
		display: "flex",
		flexWrap: "wrap",
		alignItems: "center",
		justifyContent: "space-between",
		columnGap: spacingVars["--spacing-6"],
		rowGap: spacingVars["--spacing-2"],
		maxWidth: "calc(1200px + 2 * 1.5rem)",
		marginInline: "auto",
		boxSizing: "border-box",
		width: "100%",
		paddingBlock: spacingVars["--spacing-3"],
		paddingInline: spacingVars["--spacing-6"],
	},
	name: {
		display: "inline-flex",
		alignItems: "center",
		gap: spacingVars["--spacing-2"],
		color: colorVars["--color-text-primary"],
		textDecoration: "none",
		fontWeight: 570,
		letterSpacing: "-0.014em",
		fontSize: "0.9375rem",
	},
	face: { display: "inline-flex" },
	right: {
		display: "flex",
		alignItems: "center",
		flexWrap: "wrap",
		// On a phone this is the second row: nav on the left, tools at the right edge.
		justifyContent: "space-between",
		flexGrow: { default: 1, [TABLET]: 0 },
		columnGap: {
			default: spacingVars["--spacing-2"],
			[TABLET]: spacingVars["--spacing-4"],
		},
		rowGap: spacingVars["--spacing-1"],
	},
	nav: {
		display: "flex",
		flexWrap: "wrap",
		alignItems: "center",
		columnGap: { default: "1rem", [TABLET]: spacingVars["--spacing-6"] },
		margin: 0,
		padding: 0,
		listStyle: "none",
	},
	item: { position: "relative" },
	link: {
		display: "inline-block",
		fontSize: "0.875rem",
		letterSpacing: "-0.006em",
		textDecoration: "none",
		borderRadius: radiusVars["--radius-element"],
		paddingBlock: spacingVars["--spacing-1"],
		color: {
			default: colorVars["--color-text-secondary"],
			":hover": colorVars["--color-text-primary"],
		},
		transitionProperty: "color",
		transitionDuration: "120ms",
	},
	linkActive: { color: colorVars["--color-text-primary"] },
	// Its own view-transition name (global.css), so it slides from the old item to the new one.
	navMark: {
		position: "absolute",
		insetInline: 0,
		// On the bar's own hairline.
		insetBlockEnd: { default: "-2px", [TABLET]: "calc(-0.875rem - 1px)" },
		// A border and not a fill, so it is still there in forced colours.
		borderBlockEndWidth: "2px",
		borderBlockEndStyle: "solid",
		borderBlockEndColor: colorVars["--color-accent"],
		viewTransitionName: "nav-mark",
	},
	tools: {
		display: "flex",
		alignItems: "center",
		gap: spacingVars["--spacing-1"],
		// The last icon, not its box, lines up with the page edge.
		marginInlineEnd: "-0.5rem",
	},
});

function isActive(pathname: string, url: string) {
	if (url === "/") {
		return pathname === "/";
	}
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

const search = stylex.create({
	// A field to look at, an icon where there is no room for one.
	link: {
		boxSizing: "border-box",
		display: "inline-flex",
		alignItems: "center",
		justifyContent: { default: "center", [DESKTOP]: "flex-start" },
		gap: spacingVars["--spacing-2"],
		width: { default: "2rem", [DESKTOP]: "11rem" },
		height: "2rem",
		paddingInlineStart: { default: 0, [DESKTOP]: spacingVars["--spacing-2"] },
		paddingInlineEnd: { default: 0, [DESKTOP]: spacingVars["--spacing-1"] },
		marginInlineEnd: { default: 0, [DESKTOP]: spacingVars["--spacing-2"] },
		borderRadius: radiusVars["--radius-element"],
		fontSize: "0.8125rem",
		textDecoration: "none",
		color: {
			default: colorVars["--color-text-disabled"],
			":hover": colorVars["--color-text-primary"],
		},
		backgroundColor: {
			default: "transparent",
			":hover": colorVars["--color-background-muted"],
			[DESKTOP]: {
				default: colorVars["--color-background-card"],
				":hover": colorVars["--color-background-muted"],
			},
		},
		boxShadow: {
			default: "none",
			[DESKTOP]: `inset 0 0 0 1px ${colorVars["--color-border"]}, var(--shadow-low)`,
		},
		transitionProperty: "color, background-color",
		transitionDuration: "120ms",
	},
	words: { display: { default: "none", [DESKTOP]: "contents" } },
	hint: { flexGrow: 1 },
});

/**
 * The site's header: a person's name with their face (the site logo, or the cat when none is set),
 * plain text links. A small pink block marks where you are.
 */
export function Masthead({
	siteTitle,
	logo,
	menu,
	pathname,
	isLoggedIn,
	mode,
	onModeChange,
	onSearch,
}: {
	siteTitle: string;
	logo?: { url: string; alt: string } | null;
	menu: NavItem[];
	pathname: string;
	isLoggedIn: boolean;
	mode: ThemeMode;
	onModeChange: (mode: ThemeMode) => void;
	/** Opens the command palette; the link still works as /search without JS. */
	onSearch?: () => void;
}) {
	return (
		<header {...stylex.props(styles.glass)}>
			<div {...stylex.props(styles.bar)}>
				<a href="/" {...stylex.props(styles.name)}>
					{logo ? (
						<Avatar name={siteTitle} src={logo.url} size="sm" tooltip={false} />
					) : (
						<span role="img" aria-label={siteTitle} {...stylex.props(styles.face)}>
							<Cat size="1.5rem" />
						</span>
					)}
					<span>{siteTitle}</span>
				</a>
				<div {...stylex.props(styles.right)}>
					<nav aria-label="Primary">
						<ul {...stylex.props(styles.nav)}>
							{menu.map((item) => (
								<li key={item.url} {...stylex.props(styles.item)}>
									<a
										href={item.url}
										target={item.target}
										aria-current={isActive(pathname, item.url) ? "page" : undefined}
										{...stylex.props(
											styles.link,
											isActive(pathname, item.url) && styles.linkActive,
										)}
									>
										{item.label}
									</a>
									{isActive(pathname, item.url) ? (
										<span aria-hidden="true" {...stylex.props(styles.navMark)} />
									) : null}
								</li>
							))}
							{isLoggedIn ? (
								<li>
									<a href="/_emdash/admin" {...stylex.props(styles.link)}>
										Admin
									</a>
								</li>
							) : null}
						</ul>
					</nav>
					<div {...stylex.props(styles.tools)}>
						<a
							href="/search"
							aria-label="Search (⌘K)"
							onClick={(e) => {
								if (!onSearch || e.metaKey || e.ctrlKey || e.shiftKey) {
									return;
								}
								e.preventDefault();
								onSearch();
							}}
							{...stylex.props(search.link)}
						>
							<SearchIcon />
							<span aria-hidden="true" {...stylex.props(search.words)}>
								<span {...stylex.props(search.hint)}>Search</span>
								<Kbd keys="mod+k" />
							</span>
						</a>
						<ThemeToggle mode={mode} onChange={onModeChange} />
					</div>
				</div>
			</div>
		</header>
	);
}
