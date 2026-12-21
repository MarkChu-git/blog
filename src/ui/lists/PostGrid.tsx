import * as stylex from "@stylexjs/stylex";
import { ClickableCard } from "@astryxdesign/core/ClickableCard";
import { Heading } from "@astryxdesign/core/Heading";
import { Text } from "@astryxdesign/core/Text";
import {
	colorVars,
	radiusVars,
	spacingVars,
} from "@astryxdesign/core/theme/tokens.stylex";
import { formatDate } from "../format";
import { TagChips, type Chip } from "../TagChips";
import type { ResolvedImage } from "./image";

const styles = stylex.create({
	grid: {
		listStyle: "none",
		margin: 0,
		padding: 0,
		display: "grid",
		gridTemplateColumns: {
			default: "repeat(3, minmax(0, 1fr))",
			"@media (max-width: 900px)": "repeat(2, minmax(0, 1fr))",
			"@media (max-width: 600px)": "minmax(0, 1fr)",
		},
		gap: spacingVars["--spacing-6"],
	},
	item: { display: "flex", flexDirection: "column", minWidth: 0 },
	card: { flexGrow: 1, display: "flex", flexDirection: "column" },
	media: {
		aspectRatio: "16 / 10",
		overflow: "hidden",
		borderRadius: radiusVars["--radius-element"],
		backgroundColor: colorVars["--color-background-muted"],
		marginBlockEnd: spacingVars["--spacing-4"],
		display: "grid",
		placeItems: "center",
	},
	img: { width: "100%", height: "100%", objectFit: "cover", display: "block" },
	body: {
		display: "flex",
		flexDirection: "column",
		gap: spacingVars["--spacing-2"],
		flexGrow: 1,
	},
	tags: { marginBlockStart: spacingVars["--spacing-3"] },
});

export interface PostCardData {
	href: string;
	title: string;
	excerpt?: string | null;
	image?: ResolvedImage;
	date?: Date | string | null;
	readingTime?: number;
	tags?: Chip[];
}

function PostCard({ post }: { post: PostCardData }) {
	const meta = [
		post.date ? formatDate(post.date) : null,
		post.readingTime ? `${post.readingTime} min` : null,
	]
		.filter(Boolean)
		.join(" · ");
	const tags = post.tags?.slice(0, 2) ?? [];

	return (
		<ClickableCard label={post.title} href={post.href} padding={3} xstyle={styles.card}>
			<div {...stylex.props(styles.media)} aria-hidden={post.image ? undefined : true}>
				{post.image ? (
					<img
						src={post.image.src}
						alt={post.image.alt}
						width={post.image.width}
						height={post.image.height}
						loading="lazy"
						decoding="async"
						{...stylex.props(styles.img)}
					/>
				) : (
					<Text type="display-2" color="disabled">
						{post.title.charAt(0)}
					</Text>
				)}
			</div>
			<div {...stylex.props(styles.body)}>
				{meta ? (
					<Text size="sm" color="secondary">
						{meta}
					</Text>
				) : null}
				<Heading level={2} weight="semibold">
					{post.title}
				</Heading>
				{post.excerpt ? (
					<Text color="secondary" maxLines={2} textWrap="pretty">
						{post.excerpt}
					</Text>
				) : null}
				{tags.length > 0 ? (
					<div {...stylex.props(styles.tags)}>
						<TagChips items={tags} />
					</div>
				) : null}
			</div>
		</ClickableCard>
	);
}

/** Responsive 3/2/1-column grid of post cards. */
export function PostGrid({ posts }: { posts: PostCardData[] }) {
	return (
		<ul {...stylex.props(styles.grid)}>
			{posts.map((p) => (
				<li key={p.href} {...stylex.props(styles.item)}>
					<PostCard post={p} />
				</li>
			))}
		</ul>
	);
}
