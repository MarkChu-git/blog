import { Button } from "@astryxdesign/core/Button";
import { Link } from "@astryxdesign/core/Link";
import { Text } from "@astryxdesign/core/Text";
import { colorVars, spacingVars } from "@astryxdesign/core/theme/tokens.stylex";
import * as stylex from "@stylexjs/stylex";

import { DEFAULT_LOCALE, localePath, type Locale } from "../../i18n/locale";
import { pageStrings } from "../../i18n/page";
import { Container } from "../Container";
import { enter } from "../motion";
import { ProjectCards, type ProjectCardProps } from "../showcase/ProjectCard";
import { NoteCards, type Note } from "./NoteCards";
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
		fontWeight: "var(--title-weight, 580)",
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
	projects: ProjectCardProps[];
	posts: IndexEntry[];
	notes: Note[];
}

/** Home: a name, one sentence and the wall; then the work, the writing and the notes. */
export function HomePage({
	locale = DEFAULT_LOCALE,
	name,
	seed = name,
	tagline,
	hasAbout,
	projects,
	posts,
	notes,
}: HomePageProps) {
	const t = pageStrings[locale].home;
	const isEmpty = posts.length === 0 && notes.length === 0 && projects.length === 0;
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
				<Wall seed={seed} />
			</div>

			{projects.length > 0 ? (
				<Section
					title={t.projects}
					href={localePath(locale, "/projects")}
					linkLabel={t.allProjects}
				>
					<ProjectCards locale={locale} projects={projects} level={3} />
				</Section>
			) : null}

			{posts.length > 0 ? (
				<Section title={t.writing} href={localePath(locale, "/posts")} linkLabel={t.allWriting}>
					<PostIndex locale={locale} entries={posts} />
				</Section>
			) : null}

			{notes.length > 0 ? (
				<Section title={t.notes} href={localePath(locale, "/notes")} linkLabel={t.allNotes}>
					<NoteCards locale={locale} notes={notes} />
				</Section>
			) : null}

			{isEmpty ? (
				<Text color="secondary">
					{t.empty} <Link href="/_emdash/admin">{t.emptyLink}</Link>
				</Text>
			) : null}
		</Container>
	);
}
