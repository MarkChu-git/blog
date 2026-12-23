import { payloadParseSearch, payloadStringifySearch } from "@payloadcms/tanstack-start/shared";
import { createRouter } from "@tanstack/react-router";

import { routeTree } from "./routeTree.gen";
import { NotFoundPage } from "./site/NotFoundPage";

export function getRouter() {
	return createRouter({
		defaultNotFoundComponent: NotFoundPage,
		parseSearch: payloadParseSearch,
		routeTree,
		scrollRestoration: true,
		stringifySearch: payloadStringifySearch,
	});
}

declare module "@tanstack/react-router" {
	interface Register {
		router: ReturnType<typeof getRouter>;
	}
}
