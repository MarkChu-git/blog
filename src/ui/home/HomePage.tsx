import type { ReactNode } from "react";
import * as stylex from "@stylexjs/stylex";
import { Heading } from "@astryxdesign/core/Heading";
import { Link } from "@astryxdesign/core/Link";
import { Text } from "@astryxdesign/core/Text";
import { spacingVars } from "@astryxdesign/core/theme/tokens.stylex";
import { Container } from "../Container";
import { EntryList, type Entry } from "../EntryList";
import { NoteList, type Note } from "./NoteList";
import { Section } from "./Section";

const styles = stylex.create({
	intro: {
		display: "flex",
		flexDirection: "column",
		gap: spacingVars["--spacing-4"],
		alignItems: "flex-start",
	},
});

export interface HomePageProps {
	tagline: string;
	hasAbout: boolean;
	posts: Entry[];
	notes: Note[];
	/** Rendered Portable Text of the About intro (Astro-only), if any. */
	children?: ReactNode;
}

/** Home: a short letter. Tagline, intro, recent writing, recent notes. */
export function HomePage({ tagline, hasAbout, posts, notes, children }: HomePageProps) {
	const isEmpty = posts.length === 0 && notes.length === 0;
	return (
		<Container>
			<div {...stylex.props(styles.intro)}>
				<Heading level={1} type="display-2" textWrap="balance">
					{tagline}
				</Heading>
				{children}
				{hasAbout ? (
					<Link href="/pages/about" size="sm" color="secondary">
						More about me <span aria-hidden="true">&rarr;</span>
					</Link>
				) : null}
			</div>

			{posts.length > 0 ? (
				<Section title="Writing" href="/posts" linkLabel="All writing">
					<EntryList entries={posts} />
				</Section>
			) : null}

			{notes.length > 0 ? (
				<Section title="Notes" href="/notes" linkLabel="All notes">
					<NoteList notes={notes} />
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
