import * as stylex from "@stylexjs/stylex";
import { Heading } from "@astryxdesign/core/Heading";
import { Text } from "@astryxdesign/core/Text";
import {
	colorVars,
	radiusVars,
	spacingVars,
} from "@astryxdesign/core/theme/tokens.stylex";
import { Container, PageHeader } from "../Container";
import { TagChips, type Chip } from "../TagChips";
import { formatDate } from "../format";

const styles = stylex.create({
	list: {
		listStyle: "none",
		margin: 0,
		padding: 0,
		display: "flex",
		flexDirection: "column",
	},
	item: {
		display: "flex",
		flexDirection: "column",
		gap: spacingVars["--spacing-3"],
		paddingBlock: spacingVars["--spacing-6"],
		borderBottomWidth: "1px",
		borderBottomStyle: "solid",
		borderBottomColor: colorVars["--color-border"],
		":first-child": { paddingBlockStart: 0 },
		":last-child": { borderBottomWidth: 0 },
	},
	link: {
		display: "flex",
		flexDirection: "column",
		gap: spacingVars["--spacing-1"],
		color: "inherit",
		textDecoration: "none",
		borderRadius: radiusVars["--radius-element"],
	},
});

export interface PostRow {
	href: string;
	title: string;
	excerpt?: string | null;
	date?: Date | null;
	tags: Chip[];
}

/** All posts, newest first: date, title, excerpt, tags. */
export function PostsPage({ posts }: { posts: PostRow[] }) {
	return (
		<Container>
			<PageHeader
				title="Writing"
				description={`${posts.length} ${posts.length === 1 ? "article" : "articles"}, newest first.`}
			/>
			{posts.length === 0 ? (
				<Text color="secondary">Nothing here yet.</Text>
			) : (
				<ul {...stylex.props(styles.list)}>
					{posts.map((p) => (
						<li key={p.href} {...stylex.props(styles.item)}>
							<a href={p.href} {...stylex.props(styles.link)}>
								{p.date ? (
									<Text size="xsm" color="disabled" hasTabularNumbers>
										{formatDate(p.date)}
									</Text>
								) : null}
								<Heading level={2} type="display-3" weight="semibold">
									{p.title}
								</Heading>
								{p.excerpt ? (
									<Text color="secondary" textWrap="pretty">
										{p.excerpt}
									</Text>
								) : null}
							</a>
							<TagChips items={p.tags} />
						</li>
					))}
				</ul>
			)}
		</Container>
	);
}
