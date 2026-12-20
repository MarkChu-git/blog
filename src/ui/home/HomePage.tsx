import { Avatar } from "@astryxdesign/core/Avatar";
import { Heading } from "@astryxdesign/core/Heading";
import { Link } from "@astryxdesign/core/Link";
import { Text } from "@astryxdesign/core/Text";
import { spacingVars } from "@astryxdesign/core/theme/tokens.stylex";
import * as stylex from "@stylexjs/stylex";
import type { ReactNode } from "react";

import { Container } from "../Container";
import type { Entry } from "../EntryList";
import { enter } from "../motion";
import { NoteList, type Note } from "./NoteList";
import { PostIndex } from "./PostIndex";
import { Section } from "./Section";

const styles = stylex.create({
	intro: {
		display: "flex",
		flexDirection: "column",
		gap: spacingVars["--spacing-4"],
		alignItems: "flex-start",
	},
	who: {
		display: "flex",
		flexDirection: "column",
		gap: spacingVars["--spacing-2"],
	},
});

export interface HomePageProps {
	/** The person's name: the site title. */
	name: string;
	logo?: { url: string; alt: string } | null;
	tagline: string;
	hasAbout: boolean;
	posts: Entry[];
	notes: Note[];
	/** Decorative background island (hydrated by the page), if any. */
	backdrop?: ReactNode;
	/** Hydrated replacement for the plain name heading, if any. */
	title?: ReactNode;
	/** Rendered Portable Text of the About intro (Astro-only), if any. */
	children?: ReactNode;
}

/** Home: one person introducing themselves, then what they wrote lately. */
export function HomePage({
	name,
	logo,
	tagline,
	hasAbout,
	posts,
	notes,
	backdrop,
	title,
	children,
}: HomePageProps) {
	const isEmpty = posts.length === 0 && notes.length === 0;
	return (
		<>
			{backdrop}
			<Container>
				<div {...stylex.props(styles.intro)}>
					<div data-enter style={enter(0)}>
						<Avatar name={name} src={logo?.url} size={64} tooltip={false} />
					</div>
					<div data-enter style={enter(1)} {...stylex.props(styles.who)}>
						{title ?? (
							<Heading level={1} type="display-2">
								{name}
							</Heading>
						)}
						<Text type="large" color="secondary" textWrap="balance">
							{tagline}
						</Text>
					</div>
					{children ? (
						<div className="home-lede" data-enter style={enter(2)}>
							{children}
						</div>
					) : null}
					{hasAbout ? (
						<div data-enter style={enter(3)}>
							<Link href="/pages/about" size="sm" color="secondary">
								More about me <span aria-hidden="true">&rarr;</span>
							</Link>
						</div>
					) : null}
				</div>

				{posts.length > 0 ? (
					<Section title="Writing" href="/posts" linkLabel="All writing" enterIndex={4}>
						<PostIndex entries={posts} />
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
		</>
	);
}
