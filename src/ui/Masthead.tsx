import { Avatar } from "@astryxdesign/core/Avatar";
import { colorVars, radiusVars, spacingVars } from "@astryxdesign/core/theme/tokens.stylex";
import * as stylex from "@stylexjs/stylex";

import type { ThemeMode } from "./theme-mode";
import { ThemeToggle } from "./ThemeToggle";

export interface NavItem {
	label: string;
	url: string;
	target?: string;
}

const styles = stylex.create({
	bar: {
		display: "flex",
		flexWrap: "wrap",
		alignItems: "center",
		justifyContent: "space-between",
		columnGap: spacingVars["--spacing-6"],
		rowGap: spacingVars["--spacing-2"],
		maxWidth: "1200px",
		marginInline: "auto",
		boxSizing: "border-box",
		width: "100%",
		paddingBlock: spacingVars["--spacing-5"],
		paddingInline: spacingVars["--spacing-6"],
	},
	name: {
		display: "inline-flex",
		alignItems: "center",
		gap: spacingVars["--spacing-3"],
		color: colorVars["--color-text-primary"],
		textDecoration: "none",
		fontWeight: 600,
		letterSpacing: "-0.01em",
		fontSize: "0.9375rem",
	},
	right: {
		display: "flex",
		alignItems: "center",
		flexWrap: "wrap",
		columnGap: spacingVars["--spacing-5"],
		rowGap: spacingVars["--spacing-1"],
	},
	nav: {
		display: "flex",
		flexWrap: "wrap",
		alignItems: "center",
		columnGap: spacingVars["--spacing-5"],
		margin: 0,
		padding: 0,
		listStyle: "none",
	},
	link: {
		fontSize: "0.875rem",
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
	linkActive: {
		color: colorVars["--color-text-primary"],
		textDecorationLine: "underline",
		textDecorationColor: colorVars["--color-accent"],
		textDecorationThickness: "2px",
		textUnderlineOffset: "0.4em",
	},
	tools: {
		display: "flex",
		alignItems: "center",
		gap: spacingVars["--spacing-1"],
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

const iconLink = stylex.create({
	base: {
		display: "inline-flex",
		alignItems: "center",
		justifyContent: "center",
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
});

/**
 * The site's header: a person's name with their face, plain text links. No pills, no bar
 * background. The name is the logo.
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
		<header style={{ viewTransitionName: "masthead", position: "relative", zIndex: 2 }}>
			<div {...stylex.props(styles.bar)}>
				<a href="/" {...stylex.props(styles.name)}>
					<Avatar name={siteTitle} src={logo?.url} size="sm" tooltip={false} />
					<span>{siteTitle}</span>
				</a>
				<div {...stylex.props(styles.right)}>
					<nav aria-label="Primary">
						<ul {...stylex.props(styles.nav)}>
							{menu.map((item) => (
								<li key={item.url}>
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
							{...stylex.props(iconLink.base)}
						>
							<SearchIcon />
						</a>
						<ThemeToggle mode={mode} onChange={onModeChange} />
					</div>
				</div>
			</div>
		</header>
	);
}
