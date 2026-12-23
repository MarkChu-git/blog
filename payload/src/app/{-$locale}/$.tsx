import { createFileRoute, notFound } from "@tanstack/react-router";

import { loadFrame } from "../../site/content.functions";

/** Every address that is no page: the 404, in the language of the address. */
export const Route = createFileRoute("/{-$locale}/$")({
	loader: async ({ context }) => {
		throw notFound({ data: await loadFrame({ data: context.locale }) });
	},
});
