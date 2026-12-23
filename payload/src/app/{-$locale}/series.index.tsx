import { createFileRoute } from "@tanstack/react-router";

import { SeriesIndex } from "../../../../src/ui/article/SeriesIndex";
import { loadSeriesList } from "../../site/content.functions";
import { Site } from "../../site/Site";

export const Route = createFileRoute("/{-$locale}/series/")({
	loader: ({ context }) => loadSeriesList({ data: context.locale }),
	component: AllSeries,
});

function AllSeries() {
	const data = Route.useLoaderData();
	return (
		<Site frame={data} path="/series" title={data.intro.title} description={data.intro.description}>
			<SeriesIndex locale={data.locale} intro={data.intro} series={data.series} />
		</Site>
	);
}
