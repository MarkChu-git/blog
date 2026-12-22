import { Text } from "@astryxdesign/core/Text";

import { Container, PageHeader } from "../Container";
import { PostIndex, type IndexEntry } from "./PostIndex";

/** All posts, newest first. */
export function PostsPage({ posts }: { posts: IndexEntry[] }) {
	return (
		<Container>
			<PageHeader title="Writing" />
			{posts.length === 0 ? (
				<Text color="secondary">Nothing here yet.</Text>
			) : (
				<PostIndex level={2} entries={posts} />
			)}
		</Container>
	);
}
