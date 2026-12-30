import { colorVars, spacingVars } from "@astryxdesign/core/theme/tokens.stylex";
import { VisuallyHidden } from "@astryxdesign/core/VisuallyHidden";
import * as stylex from "@stylexjs/stylex";

import { Cat } from "../features/cat/Cat";
import { DEFAULT_LOCALE, localePath, type Locale } from "../i18n/locale";
import { shellStrings } from "../i18n/shell";

const MEDIUM = "@media (min-width: 800px)";

const styles = stylex.create({
	footer: {
		borderBlockStartWidth: "1px",
		borderBlockStartStyle: "solid",
		borderBlockStartColor: colorVars["--color-border"],
		backgroundColor: colorVars["--color-background-surface"],
	},
	inner: {
		position: "relative",
		display: "flex",
		flexDirection: "column",
		justifyContent: "space-between",
		gap: spacingVars["--spacing-10"],
		minHeight: { default: "11rem", [MEDIUM]: "13rem" },
		maxWidth: "calc(1200px + 2 * 1.5rem)",
		marginInline: "auto",
		boxSizing: "border-box",
		width: "100%",
		paddingBlockStart: spacingVars["--spacing-10"],
		paddingBlockEnd: spacingVars["--spacing-6"],
		paddingInline: spacingVars["--spacing-6"],
	},
	links: {
		listStyle: "none",
		margin: 0,
		padding: 0,
		display: "flex",
		flexWrap: "wrap",
		alignItems: "baseline",
		columnGap: spacingVars["--spacing-6"],
		rowGap: spacingVars["--spacing-1"],
	},
	link: {
		display: "inline-block",
		padding: 0,
		paddingBlock: spacingVars["--spacing-1"],
		borderWidth: 0,
		backgroundColor: "transparent",
		fontFamily: "inherit",
		fontSize: "0.875rem",
		fontWeight: 510,
		lineHeight: 1.5,
		letterSpacing: "calc(var(--tracking) * -0.006em)",
		color: {
			default: colorVars["--color-text-secondary"],
			":hover": colorVars["--color-text-primary"],
		},
		textDecoration: "none",
		cursor: "pointer",
		transitionProperty: "color",
		transitionDuration: "120ms",
	},
	// Of no use without a keyboard.
	keys: { display: { default: "inline-block", "@media (hover: none)": "none" } },
	small: {
		display: "flex",
		flexWrap: "wrap",
		columnGap: spacingVars["--spacing-4"],
		rowGap: spacingVars["--spacing-1"],
		margin: 0,
		fontSize: "0.8125rem",
		lineHeight: 1.5,
		color: colorVars["--color-text-disabled"],
		// Clear of the cat.
		maxWidth: { default: "calc(100% - 7.5rem)", [MEDIUM]: "none" },
	},
	credit: {
		color: "inherit",
		textDecorationLine: { default: "none", ":hover": "underline" },
		textUnderlineOffset: "0.2em",
	},
	cat: {
		position: "absolute",
		insetBlockEnd: 0,
		insetInlineEnd: spacingVars["--spacing-6"],
		lineHeight: 0,
		// The painting has a clear edge, a 32nd of its width; its ears end where the text does.
		translate: "3%",
	},
});

/** The end of every page: a few quiet links, and the cat looking over the edge. */
export function Footer({
	locale = DEFAULT_LOCALE,
	siteTitle,
	year,
	credit,
}: {
	locale?: Locale;
	siteTitle: string;
	year: number;
	credit?: { label: string; href: string } | null;
}) {
	const t = shellStrings[locale];
	return (
		<footer {...stylex.props(styles.footer)}>
			<div {...stylex.props(styles.inner)}>
				<ul {...stylex.props(styles.links)}>
					<li>
						<a href={localePath(locale, "/rss.xml")} {...stylex.props(styles.link)}>
							{t.rss}
						</a>
					</li>
					<li>
						<a href={localePath(locale, "/archive")} {...stylex.props(styles.link)}>
							{t.archive}
						</a>
					</li>
					<li>
						<button type="button" data-shortcuts="" {...stylex.props(styles.link, styles.keys)}>
							{t.shortcuts}
						</button>
					</li>
				</ul>
				<p {...stylex.props(styles.small)}>
					<span>
						&copy; {year} {siteTitle}
					</span>
					{credit ? (
						<a
							href={credit.href}
							target="_blank"
							rel="noopener noreferrer"
							{...stylex.props(styles.credit)}
						>
							{credit.label}
							<VisuallyHidden> {t.newTab}</VisuallyHidden>
						</a>
					) : null}
				</p>
				<div {...stylex.props(styles.cat)}>
					<Cat size="clamp(6.5rem, 11vw, 9rem)" peek />
				</div>
			</div>
		</footer>
	);
}
