import { createFileRoute, notFound, Outlet } from "@tanstack/react-router";

/** The site in both languages: without a prefix it is English, under `/zh` Chinese. */
export const Route = createFileRoute("/{-$locale}")({
	beforeLoad: ({ params }) => {
		if (params.locale !== undefined && params.locale !== "zh") {
			throw notFound();
		}
		return { locale: params.locale === "zh" ? ("zh" as const) : ("en" as const) };
	},
	component: Outlet,
});
