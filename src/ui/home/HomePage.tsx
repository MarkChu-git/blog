import { Button } from "@astryxdesign/core/Button";
import { Link } from "@astryxdesign/core/Link";
import { Text } from "@astryxdesign/core/Text";
import { colorVars, radiusVars, spacingVars } from "@astryxdesign/core/theme/tokens.stylex";
import * as stylex from "@stylexjs/stylex";
import type { ReactNode } from "react";

import { Container } from "../Container";
import { enter } from "../motion";
import { ProjectCards, type ProjectCardProps } from "../showcase/ProjectCard";
import { NoteCards, type Note } from "./NoteCards";
import { PostIndex, type IndexEntry } from "./PostIndex";
import { Section } from "./Section";
import { Wall } from "./Wall";

const MEDIUM = "@media (min-width: 800px)";

const styles = stylex.create({
	name: {
		margin: 0,
		fontSize: "clamp(2.75rem, 2.4rem + 2.9vw, 5.25rem)",
		fontWeight: 580,
		lineHeight: 1,
		letterSpacing: "-0.044em",
		// The first letter's side bearing, pulled back onto the margin line.
		marginInlineStart: "-0.05em",
		textWrap: "balance",
	},
	// The newest post, one click from the top.
	latest: {
		position: "relative",
		boxSizing: "border-box",
		display: "inline-flex",
		alignItems: "center",
		gap: spacingVars["--spacing-2"],
		maxWidth: "100%",
		marginBlockEnd: spacingVars["--spacing-6"],
		paddingBlock: "0.3125rem",
		paddingInline: "0.625rem",
		borderWidth: "1px",
		borderStyle: "solid",
		borderColor: colorVars["--color-border"],
		borderRadius: radiusVars["--radius-element"],
		backgroundColor: colorVars["--color-background-card"],
		boxShadow: "var(--shadow-low)",
		fontSize: "0.8125rem",
		lineHeight: 1.4,
		color: {
			default: colorVars["--color-text-secondary"],
			":hover": colorVars["--color-text-primary"],
		},
		textDecoration: "none",
		transitionProperty: "color",
		transitionDuration: "120ms",
	},
	dot: {
		flexShrink: 0,
		width: "0.4375rem",
		height: "0.4375rem",
		borderRadius: "2px",
		backgroundColor: colorVars["--color-accent"],
	},
	latestTitle: {
		overflow: "hidden",
		textOverflow: "ellipsis",
		whiteSpace: "nowrap",
	},
	lead: {
		display: "flex",
		flexDirection: "column",
		alignItems: "flex-start",
		gap: spacingVars["--spacing-6"],
	},
	actions: { display: "flex", flexWrap: "wrap", gap: spacingVars["--spacing-2"] },
	intro: {
		display: "grid",
		gridTemplateColumns: {
			default: "minmax(0, 1fr)",
			[MEDIUM]: "minmax(0, 7fr) minmax(0, 5fr)",
		},
		columnGap: "4rem",
		rowGap: spacingVars["--spacing-5"],
		marginBlockStart: spacingVars["--spacing-5"],
	},
	tagline: {
		margin: 0,
		fontSize: "clamp(1.1875rem, 1.1rem + 0.5vw, 1.5rem)",
		fontWeight: 450,
		lineHeight: 1.35,
		letterSpacing: "-0.018em",
		color: colorVars["--color-text-secondary"],
		textWrap: "balance",
	},
	words: {
		display: "flex",
		flexDirection: "column",
		alignItems: "flex-start",
		gap: spacingVars["--spacing-3"],
		// Level with the tagline's first line.
		paddingBlockStart: { default: 0, [MEDIUM]: "0.3rem" },
	},
	wall: { marginBlockStart: { default: spacingVars["--spacing-10"], [MEDIUM]: "3.5rem" } },
});

export interface HomePageProps {
	/** The person's name: the site title. */
	name: string;
	tagline: string;
	hasAbout: boolean;
	projects: ProjectCardProps[];
	posts: IndexEntry[];
	notes: Note[];
	/** Rendered Portable Text of the About intro (Astro-only), if any. */
	children?: ReactNode;
}

/** Home: a name, a few sentences and the wall, then the work, the writing and the notes. */
export function HomePage({
	name,
	tagline,
	hasAbout,
	projects,
	posts,
	notes,
	children,
}: HomePageProps) {
	const latest = posts.at(0);
	const isEmpty = posts.length === 0 && notes.length === 0 && projects.length === 0;
	return (
		<Container>
			{latest?.href && latest.title ? (
				<a href={latest.href} data-enter data-lit style={enter(0)} {...stylex.props(styles.latest)}>
					<span aria-hidden="true" {...stylex.props(styles.dot)} />
					<span {...stylex.props(styles.latestTitle)}>New: {latest.title}</span>
					<span aria-hidden="true">&rarr;</span>
				</a>
			) : null}
			<h1 data-enter style={enter(1)} {...stylex.props(styles.name)}>
				{name}
			</h1>
			<div {...stylex.props(styles.intro)}>
				<div data-enter style={enter(2)} {...stylex.props(styles.lead)}>
					<p {...stylex.props(styles.tagline)}>{tagline}</p>
					<div {...stylex.props(styles.actions)}>
						<Button label="Read my writing" href="/posts" variant="primary" />
						{hasAbout ? (
							<Button label="More about me" href="/pages/about" variant="secondary" />
						) : null}
					</div>
				</div>
				{children ? (
					<div data-enter style={enter(3)} {...stylex.props(styles.words)}>
						<div className="home-lede">{children}</div>
					</div>
				) : null}
			</div>
			<div {...stylex.props(styles.wall)}>
				<Wall seed={name} />
			</div>

			{projects.length > 0 ? (
				<Section title="Projects" href="/projects" linkLabel="All projects">
					<ProjectCards projects={projects} level={3} />
				</Section>
			) : null}

			{posts.length > 0 ? (
				<Section title="Writing" href="/posts" linkLabel="All writing">
					<PostIndex entries={posts} />
				</Section>
			) : null}

			{notes.length > 0 ? (
				<Section title="Notes" href="/notes" linkLabel="All notes">
					<NoteCards notes={notes} />
				</Section>
			) : null}

			{isEmpty ? (
				<Text color="secondary">
					Nothing published yet. <Link href="/_emdash/admin">Write something.</Link>
				</Text>
			) : null}
		</Container>
	);
}
