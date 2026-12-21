import { Text } from "@astryxdesign/core/Text";

import { Container, PageHeader } from "../Container";
import { PostIndex } from "../home/PostIndex";
import type { PostRow } from "../home/PostsPage";

/** Posts filtered by a taxonomy term (category or tag). */
export function TermPage({
	kind,
	label,
	posts,
	emptyMessage,
}: {
	kind: "Category" | "Tag";
	label: string;
	posts: PostRow[];
	emptyMessage: string;
}) {
	return (
		<Container>
			<PageHeader
				kicker={kind}
				title={label}
				description={`${posts.length} ${posts.length === 1 ? "post" : "posts"}`}
			/>
			{posts.length === 0 ? (
				<Text color="secondary">{emptyMessage}</Text>
			) : (
				<PostIndex
					level={2}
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
