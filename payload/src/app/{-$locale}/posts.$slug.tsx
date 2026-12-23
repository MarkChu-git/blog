import { createFileRoute } from "@tanstack/react-router";

import { localePath } from "../../../../src/i18n/locale";
import { shellStrings } from "../../../../src/i18n/shell";
import { ArticleFigure } from "../../../../src/ui/article/ArticleFigure";
import { ArticleTags, PrevNext, SeriesNav } from "../../../../src/ui/article/ArticleFooter";
import { ArticleHeader } from "../../../../src/ui/article/ArticleHeader";
import { ArticleLayout } from "../../../../src/ui/article/ArticleLayout";
import { loadPost } from "../../site/content.functions";
import { Prose } from "../../site/Prose";
import { Site } from "../../site/Site";

export const Route = createFileRoute("/{-$locale}/posts/$slug")({
	loader: ({ context, params, location }) =>
		loadPost({
			data: {
				locale: context.locale,
				slug: params.slug,
				isPreview: "preview" in location.search,
			},
		}),
	component: Post,
});

function Post() {
	const post = Route.useLoaderData();
	const { locale, slug, meta, image, series } = post;
	return (
		<Site
			frame={post}
			path={`/posts/${slug}`}
			title={post.title}
			description={post.description}
			image={image?.src}
			type="article"
			hidden={post.isDraft}
			publishedTime={meta.dateTime}
			instead={post.translated ? undefined : "/posts"}
		>
			<ArticleLayout
				locale={locale}
				meta={meta}
				opening={
					<>
						<ArticleHeader
							locale={locale}
							slug={slug}
							title={post.title}
							excerpt={post.excerpt}
							date={meta.date}
							dateTime={meta.dateTime}
							readingTime={meta.readingTime}
						/>
						{image ? (
							<ArticleFigure slug={slug}>
								<img {...image} fetchPriority="high" />
							</ArticleFigure>
						) : null}
					</>
				}
				toc={<div data-contents={shellStrings[locale].onThisPage} />}
				ending={<PrevNext locale={locale} prev={post.prev} next={post.next} />}
			>
				<Prose value={post.content} />
				{/* Without a page for a tag yet, these lead to the list. */}
				<ArticleTags
					tags={post.tags.map((label) => ({ label, href: localePath(locale, "/posts") }))}
				/>
				{series ? <SeriesNav locale={locale} series={series} parts={series.parts} /> : null}
			</ArticleLayout>
		</Site>
	);
}
