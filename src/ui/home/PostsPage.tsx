import { Text } from "@astryxdesign/core/Text";

import { Container, PageHeader } from "../Container";
import type { CoverImage } from "../Cover";
import type { Chip } from "../TagChips";
import { PostIndex } from "./PostIndex";

export interface PostRow {
	href: string;
	title: string;
	excerpt?: string | null;
	date?: Date | null;
	image?: CoverImage;
	readingTime?: number;
	tags: Chip[];
}

/** All posts, newest first, the latest with a large cover. */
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
				<PostIndex
					level={2}
					lead
					entries={posts.map((p) => ({
						href: p.href,
						title: p.title,
						summary: p.excerpt,
						date: p.date,
						image: p.image,
						readingTime: p.readingTime,
						tags: p.tags,
					}))}
				/>
			)}
		</Container>
	);
}
