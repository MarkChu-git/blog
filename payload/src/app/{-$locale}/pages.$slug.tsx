import { createFileRoute } from "@tanstack/react-router";

import { PageArticle } from "../../../../src/ui/lists/PageArticle";
import { loadPage } from "../../site/content.functions";
import { Prose } from "../../site/Prose";
import { Site } from "../../site/Site";

export const Route = createFileRoute("/{-$locale}/pages/$slug")({
	loader: ({ context, params, location }) =>
		loadPage({
			data: {
				locale: context.locale,
				slug: params.slug,
				isPreview: "preview" in location.search,
			},
		}),
	component: Page,
});

function Page() {
	const data = Route.useLoaderData();
	const { slug } = Route.useParams();
	return (
		<Site
			frame={data}
			path={`/pages/${slug}`}
			title={data.title}
			description={data.description}
			hidden={data.isDraft}
			instead={data.translated ? undefined : "/"}
		>
			<PageArticle title={data.title}>
				<Prose value={data.content} />
			</PageArticle>
		</Site>
	);
}
