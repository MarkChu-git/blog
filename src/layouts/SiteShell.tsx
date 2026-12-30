import { Theme } from "@astryxdesign/core/theme";
import { colorVars } from "@astryxdesign/core/theme/tokens.stylex";
import { VisuallyHidden } from "@astryxdesign/core/VisuallyHidden";
import * as stylex from "@stylexjs/stylex";
import type { ReactNode } from "react";

import { Masthead, type NavItem } from "../features/masthead/Masthead";
import { DEFAULT_LOCALE, type Locale } from "../i18n/locale";
import { catTheme } from "../ui/theme/cat";
import { Footer } from "./Footer";

export type { NavItem } from "../features/masthead/Masthead";

export interface SiteShellProps {
	locale?: Locale;
	/** This page, or the nearest thing to it, in the other language. */
	otherHref?: string;
	siteTitle: string;
	menu: NavItem[];
	/** Current pathname, used to mark the active nav item. */
	pathname: string;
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
 * the palette are worked by src/features/palette/shell.ts, so a page does not have to load React.
 */
export default function SiteShell({
	locale = DEFAULT_LOCALE,
	otherHref,
	siteTitle,
	menu,
	pathname,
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
					menu={menu}
					pathname={pathname}
				/>
				<main {...stylex.props(styles.main)}>{children}</main>
				{/* Says the title of a page that came without the browser loading it (visit.ts). */}
				<VisuallyHidden aria-live="assertive" data-said="">
					{null}
				</VisuallyHidden>
				<Footer locale={locale} siteTitle={siteTitle} year={year} credit={credit} />
			</div>
		</Theme>
	);
}
