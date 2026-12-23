import { createFileRoute } from "@tanstack/react-router";

import { pageStrings } from "../../../../src/i18n/page";
import { SeriesPage } from "../../../../src/ui/article/SeriesPage";
import { loadSeries } from "../../site/content.functions";
import { Site } from "../../site/Site";

export const Route = createFileRoute("/{-$locale}/series/$slug")({
	loader: ({ context, params }) =>
		loadSeries({ data: { locale: context.locale, slug: params.slug, isPreview: false } }),
	component: OneSeries,
});

function OneSeries() {
	const data = Route.useLoaderData();
	const { locale, slug, title, description, image, parts } = data;
	const t = pageStrings[locale].series;
	return (
		<Site
			frame={data}
			path={`/series/${slug}`}
			title={t.title(title)}
			description={description ?? t.description(title, parts.length)}
			image={image?.src}
			instead={data.translated ? undefined : "/series"}
		>
			<SeriesPage
				locale={locale}
				slug={slug}
				title={title}
				description={description}
				image={image}
				parts={parts}
			/>
		</Site>
	);
}
