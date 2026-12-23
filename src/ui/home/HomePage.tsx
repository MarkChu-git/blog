import { Button } from "@astryxdesign/core/Button";
import { Link } from "@astryxdesign/core/Link";
import { Text } from "@astryxdesign/core/Text";
import { colorVars, spacingVars } from "@astryxdesign/core/theme/tokens.stylex";
import * as stylex from "@stylexjs/stylex";
import type { ReactNode } from "react";

import { DEFAULT_LOCALE, localePath, type Locale } from "../../i18n/locale";
import { pageStrings } from "../../i18n/page";
import { SeriesCards, type SeriesCardProps } from "../article/SeriesCards";
import { Container } from "../Container";
import { wall } from "../keys";
import { enter } from "../motion";
import { PostIndex, type IndexEntry } from "./PostIndex";
import { Section } from "./Section";
import { Wall } from "./Wall";

const MEDIUM = "@media (min-width: 800px)";

const styles = stylex.create({
	// The name, and beside its last line what the person does and where to start.
	opening: {
		display: "grid",
		gridTemplateColumns: {
			default: "minmax(0, 1fr)",
			[MEDIUM]: "minmax(0, 1fr) minmax(0, 24rem)",
		},
		columnGap: "4rem",
		rowGap: spacingVars["--spacing-6"],
		alignItems: "end",
	},
	name: {
		margin: 0,
		fontSize: "calc(var(--title-scale) * clamp(4rem, 3.6rem + 4.8vw, 9rem))",
		fontWeight: 580,
		lineHeight: "var(--title-leading, 0.86)",
		letterSpacing: "calc(var(--tracking) * -0.055em)",
		// The first letter's side bearing, pulled back onto the margin line.
		marginInlineStart: "calc(var(--title-scale) * -0.06em)",
		overflowWrap: "anywhere",
		// Chinese may break anywhere, and a name should not.
		wordBreak: "keep-all",
	},
	lead: {
		display: "flex",
		flexDirection: "column",
		alignItems: "flex-start",
		gap: spacingVars["--spacing-5"],
	},
	tagline: {
		margin: 0,
		fontSize: "clamp(1.125rem, 1.08rem + 0.25vw, 1.25rem)",
		fontWeight: 450,
		lineHeight: 1.45,
		letterSpacing: "calc(var(--tracking) * -0.015em)",
		color: colorVars["--color-text-secondary"],
		textWrap: "pretty",
	},
	actions: {
		display: "flex",
		flexWrap: "wrap",
		alignItems: "center",
		columnGap: spacingVars["--spacing-5"],
		rowGap: spacingVars["--spacing-3"],
	},
	wall: { marginBlockStart: { default: spacingVars["--spacing-8"], [MEDIUM]: "3rem" } },
});

export interface HomePageProps {
	locale?: Locale;
	/** The person's name: the site title. */
	name: string;
	/** What the wall is laid from: the title in the default language, so it is one wall in both. */
	seed?: string;
	tagline: string;
	hasAbout: boolean;
	series: SeriesCardProps[];
	posts: IndexEntry[];
	/** Where one writes, for a site with nothing on it yet. */
	adminHref?: string;
	/** The newest notes in their lens (`Thoughts`), when there are any. */
	thoughts?: ReactNode;
}

/** Home: a name, one sentence and the wall; then the writing, the series and the thoughts. */
export function HomePage({
	locale = DEFAULT_LOCALE,
	name,
	seed = name,
	tagline,
	hasAbout,
	series,
	posts,
	adminHref = "/_emdash/admin",
	thoughts,
}: HomePageProps) {
	const t = pageStrings[locale].home;
	const isEmpty = posts.length === 0 && !thoughts;
	return (
		<Container>
			<div {...stylex.props(styles.opening)}>
				<h1
					lang={/\p{Script=Han}/u.test(name) ? undefined : "en"}
					data-enter
					style={enter(0)}
					{...stylex.props(styles.name)}
				>
					{name}
				</h1>
				<div data-enter style={enter(1)} {...stylex.props(styles.lead)}>
					<p {...stylex.props(styles.tagline)}>{tagline}</p>
					<div {...stylex.props(styles.actions)}>
						<Button label={t.read} href={localePath(locale, "/posts")} variant="primary" />
						{hasAbout ? (
							<Link href={localePath(locale, "/pages/about")} color="secondary">
								{t.about}
							</Link>
						) : null}
					</div>
				</div>
			</div>
			<div {...stylex.props(styles.wall)}>
				<Wall keys={wall(seed)} />
			</div>

			{posts.length > 0 ? (
				<Section title={t.writing} href={localePath(locale, "/posts")} linkLabel={t.allWriting}>
					<PostIndex locale={locale} entries={posts} />
				</Section>
			) : null}

			{series.length > 0 ? (
				<Section title={t.series} href={localePath(locale, "/series")} linkLabel={t.allSeries}>
					<SeriesCards locale={locale} series={series} level={3} />
				</Section>
			) : null}

			{thoughts ? (
				<Section title={t.notes} href={localePath(locale, "/notes")} linkLabel={t.allNotes}>
					{thoughts}
				</Section>
			) : null}

			{isEmpty ? (
				<Text color="secondary">
					{t.empty} <Link href={adminHref}>{t.emptyLink}</Link>
				</Text>
			) : null}
		</Container>
	);
}
