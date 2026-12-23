import { createFileRoute } from "@tanstack/react-router";

import { PostsPage } from "../../../../src/ui/home/PostsPage";
import { loadPosts } from "../../site/content.functions";
import { Site } from "../../site/Site";

export const Route = createFileRoute("/{-$locale}/posts/")({
	loader: ({ context }) => loadPosts({ data: context.locale }),
	component: Posts,
});

function Posts() {
	const data = Route.useLoaderData();
	return (
		<Site frame={data} path="/posts" title={data.intro.title} description={data.intro.description}>
			<PostsPage locale={data.locale} intro={data.intro} posts={data.posts} />
		</Site>
	);
}
