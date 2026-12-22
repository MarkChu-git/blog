import { Avatar } from "@astryxdesign/core/Avatar";
import { colorVars, radiusVars, spacingVars } from "@astryxdesign/core/theme/tokens.stylex";
import { VisuallyHidden } from "@astryxdesign/core/VisuallyHidden";
import * as stylex from "@stylexjs/stylex";

import {
	DEFAULT_LOCALE,
	HTML_LANG,
	localePath,
	otherLocale,
	splitLocale,
	type Locale,
} from "../i18n/locale";
import { shellStrings } from "../i18n/shell";
import { Cat } from "./Cat";
import { Glow } from "./Glow";
import type { ThemeMode } from "./theme-mode";
import { ThemeToggle } from "./ThemeToggle";

export interface NavItem {
	label: string;
	url: string;
	target?: string;
}

const FORCED = "@media (forced-colors: active)";
const TABLET = "@media (min-width: 640px)";
// On a very short window (a phone on its side, high zoom) the page needs the room more.
const TALL = "@media (min-height: 480px)";

// Glass: the page shows through a little.
const SURFACE =
	"color-mix(in srgb, light-dark(var(--color-background-muted), color-mix(in srgb, var(--color-text-primary) 6%, var(--color-background-card))) 82%, transparent)";

const styles = stylex.create({
	// Only holds the tray in place: the page shows, and can be clicked, on both sides of it.
	header: {
		position: { default: "relative", [TALL]: "sticky" },
		top: 0,
		zIndex: 10,
		display: "flex",
		justifyContent: "center",
		paddingBlockStart: spacingVars["--spacing-3"],
		paddingInline: { default: spacingVars["--spacing-1"], [TABLET]: spacingVars["--spacing-3"] },
		pointerEvents: "none",
		// The glow around the tray ends at the edge of the window instead of widening the page.
		overflowX: "clip",
	},
	// A tray of keys, in the proportions of the wall on the home page.
	tray: {
		maxWidth: "100%",
		borderRadius: "14px",
		// On the same element as the name below: an ancestor with a view-transition name would leave
		// the blur nothing to see.
		backdropFilter: "blur(20px) saturate(1.6)",
		viewTransitionName: "masthead",
		boxShadow: "var(--shadow-low), 0 12px 32px -16px light-dark(#0f101833, #000000b3)",
		pointerEvents: "auto",
	},
	row: {
		display: "flex",
		flexWrap: "wrap",
		alignItems: "center",
		justifyContent: "center",
		padding: spacingVars["--spacing-1"],
	},
	home: {
		position: "relative",
		display: "inline-flex",
		alignItems: "center",
		justifyContent: "center",
		width: { default: "2rem", [TABLET]: "2.25rem" },
		height: "2.25rem",
		borderRadius: "10px",
		// The cat is as dark as a dark tray, so there it sits on something lighter.
		backgroundColor: `light-dark(transparent, color-mix(in srgb, ${colorVars["--color-text-primary"]} 9%, transparent))`,
	},
	face: {
		position: "relative",
		display: "inline-flex",
		transform: { default: "none", ":hover": "translateY(-2px) rotate(-6deg)" },
		transitionProperty: "transform",
		transitionDuration: "240ms",
		transitionTimingFunction: "var(--ease-out)",
	},
	nav: {
		display: "flex",
		flexWrap: "wrap",
		alignItems: "center",
		margin: 0,
		padding: 0,
		listStyle: "none",
	},
	item: { position: "relative", display: "grid" },
	link: {
		position: "relative",
		display: "flex",
		alignItems: "center",
		height: "2.25rem",
		paddingInline: { default: "0.3125rem", [TABLET]: spacingVars["--spacing-3"] },
		borderRadius: "10px",
		fontSize: { default: "0.8125rem", [TABLET]: "0.875rem" },
		fontWeight: 510,
		letterSpacing: "calc(var(--tracking) * -0.006em)",
		textDecoration: "none",
		color: {
			default: colorVars["--color-text-secondary"],
			":hover": colorVars["--color-text-primary"],
		},
		transitionProperty: "color",
		transitionDuration: "120ms",
	},
	linkActive: { color: colorVars["--color-text-primary"] },
	// The key you are on stands up from the tray. Its own view-transition name (global.css), so it
	// slides from the old item to the new one.
	navMark: {
		position: "absolute",
		inset: 0,
		boxSizing: "border-box",
		borderRadius: "10px",
		// Forced colours drop the fill, the shadow and the pink line: there the border is the mark.
		borderWidth: { default: "1px", [FORCED]: "2px" },
		borderStyle: "solid",
		borderColor: { default: colorVars["--color-border"], [FORCED]: "Highlight" },
		backgroundColor: `light-dark(${colorVars["--color-background-card"]}, color-mix(in srgb, ${colorVars["--color-text-primary"]} 10%, transparent))`,
		boxShadow: "inset 0 1px 0 light-dark(#ffffff, #ffffff1f), var(--shadow-low)",
		viewTransitionName: "nav-mark",
	},
	underline: {
		position: "absolute",
		insetInlineStart: "calc(50% - 0.375rem)",
		insetBlockEnd: "2px",
		width: "0.75rem",
		height: "2px",
		borderRadius: "1px",
		backgroundColor: colorVars["--color-accent"],
	},
	toolsFold: { display: "grid" },
	tools: { display: "flex", alignItems: "center" },
	tool: {
		display: "inline-flex",
		alignItems: "center",
		justifyContent: "center",
		flexShrink: 0,
		width: "2rem",
		height: "2rem",
		borderRadius: radiusVars["--radius-element"],
		color: {
			default: colorVars["--color-text-disabled"],
			":hover": colorVars["--color-text-primary"],
		},
		backgroundColor: {
			default: "transparent",
			":hover": colorVars["--color-background-muted"],
		},
		transitionProperty: "color, background-color",
		transitionDuration: "120ms",
	},
	language: { fontSize: "0.8125rem", fontWeight: 510, textDecoration: "none" },
});

function isActive(pathname: string, url: string) {
	if (splitLocale(url).path === "/") {
		return pathname === url;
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

/**
 * The site's header: a small tray that floats over the page. The face (the site logo, or the cat
 * when none is set) leads home, the key that stands up marks where you are.
 */
export function Masthead({
	locale = DEFAULT_LOCALE,
	otherHref,
	siteTitle,
	logo,
	menu,
	pathname,
	isLoggedIn,
	mode,
	onModeChange,
	onSearch,
}: {
	locale?: Locale;
	/** This page, or the nearest thing to it, in the other language. */
	otherHref?: string;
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
	const t = shellStrings[locale];
	const home = localePath(locale, "/");
	const isHome = pathname.replace(/(?<=.)\/$/u, "") === home;
	return (
		<header {...stylex.props(styles.header)}>
			<div data-tray="" {...stylex.props(styles.tray)}>
				<Glow surface={SURFACE}>
					<div data-tray-row="" {...stylex.props(styles.row)}>
						<a
							href={home}
							title={siteTitle}
							aria-current={isHome ? "page" : undefined}
							{...stylex.props(styles.home)}
						>
							{isHome ? <span aria-hidden="true" {...stylex.props(styles.navMark)} /> : null}
							<span aria-hidden="true" {...stylex.props(styles.face)}>
								{logo ? (
									<Avatar name={siteTitle} src={logo.url} size="sm" tooltip={false} />
								) : (
									<Cat size="1.5rem" />
								)}
							</span>
							<VisuallyHidden>{siteTitle}</VisuallyHidden>
						</a>
						<nav aria-label={t.nav}>
							<ul {...stylex.props(styles.nav)}>
								{menu.map((item) => (
									<li
										key={item.url}
										data-fold={isActive(pathname, item.url) ? undefined : ""}
										{...stylex.props(styles.item)}
									>
										{isActive(pathname, item.url) ? (
											<span aria-hidden="true" {...stylex.props(styles.navMark)}>
												<span {...stylex.props(styles.underline)} />
											</span>
										) : null}
										<div>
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
										</div>
									</li>
								))}
								{isLoggedIn ? (
									<li data-fold="" {...stylex.props(styles.item)}>
										<div>
											<a href="/_emdash/admin" {...stylex.props(styles.link)}>
												{t.admin}
											</a>
										</div>
									</li>
								) : null}
							</ul>
						</nav>
						<div data-fold="" {...stylex.props(styles.toolsFold)}>
							<div {...stylex.props(styles.tools)}>
								<a
									href={localePath(locale, "/search")}
									aria-label={t.search}
									title={t.search}
									onClick={(e) => {
										if (!onSearch || e.metaKey || e.ctrlKey || e.shiftKey) {
											return;
										}
										e.preventDefault();
										onSearch();
									}}
									{...stylex.props(styles.tool)}
								>
									<SearchIcon />
								</a>
								{otherHref ? (
									<a
										href={otherHref}
										hrefLang={HTML_LANG[otherLocale(locale)]}
										lang={HTML_LANG[otherLocale(locale)]}
										aria-label={t.otherLanguage.name}
										title={t.otherLanguage.name}
										{...stylex.props(styles.tool, styles.language)}
									>
										{t.otherLanguage.short}
									</a>
								) : null}
								<ThemeToggle locale={locale} mode={mode} onChange={onModeChange} />
							</div>
						</div>
					</div>
				</Glow>
			</div>
		</header>
	);
}
