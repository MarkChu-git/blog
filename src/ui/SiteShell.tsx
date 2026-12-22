import { Theme } from "@astryxdesign/core/theme";
import { colorVars } from "@astryxdesign/core/theme/tokens.stylex";
import * as stylex from "@stylexjs/stylex";
import type { ReactNode } from "react";

import { DEFAULT_LOCALE, type Locale } from "../i18n/locale";
import { Footer } from "./Footer";
import { Masthead, type NavItem } from "./Masthead";
import { catTheme } from "./theme/cat";

export type { NavItem } from "./Masthead";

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

/**
 * The frame of every page. It is plain HTML from the server: the theme button, the shortcuts and
 * the palette are worked by src/scripts/shell.ts, so a page does not have to load React.
 */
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
	return (
		<Theme theme={catTheme}>
			<div {...stylex.props(styles.page)}>
				<Masthead
					locale={locale}
					otherHref={otherHref}
					siteTitle={siteTitle}
					logo={logo}
					menu={menu}
					pathname={pathname}
					isLoggedIn={isLoggedIn}
				/>
				<main {...stylex.props(styles.main)}>{children}</main>
				<Footer locale={locale} siteTitle={siteTitle} year={year} credit={credit} />
			</div>
		</Theme>
	);
}
