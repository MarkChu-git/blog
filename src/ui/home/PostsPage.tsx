import { Text } from "@astryxdesign/core/Text";

import { Container, PageHeader } from "../Container";
import type { Chip } from "../TagChips";
import { PostIndex } from "./PostIndex";

export interface PostRow {
	href: string;
	title: string;
	excerpt?: string | null;
	date?: Date | null;
	tags: Chip[];
}

/** All posts, newest first, in the same index style as the home page. */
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
					entries={posts.map((p) => ({
						href: p.href,
						title: p.title,
						summary: p.excerpt,
						date: p.date,
						tags: p.tags,
					}))}
				/>
			)}
		</Container>
	);
}
