import { createFileRoute, notFound, Outlet } from "@tanstack/react-router";

import { loadFrame } from "../site/content.functions";

/** The site in both languages: without a prefix it is English, under `/zh` Chinese. */
export const Route = createFileRoute("/{-$locale}")({
	beforeLoad: async ({ params }) => {
		if (params.locale !== undefined && params.locale !== "zh") {
			throw notFound({ data: await loadFrame({ data: "en" }) });
		}
		return { locale: params.locale === "zh" ? ("zh" as const) : ("en" as const) };
	},
	component: Outlet,
});
