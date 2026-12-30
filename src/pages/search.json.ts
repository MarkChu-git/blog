import type { APIRoute } from "astro";

import { search } from "../features/search/search";
import { cleanQuery } from "../features/search/search-query";
import { toLocale } from "../i18n/locale";

/** What the command palette asks. */
export const GET: APIRoute = async ({ url, currentLocale }) => {
	const query = cleanQuery(url.searchParams.get("q"));
	return Response.json({ items: await search(query, toLocale(currentLocale), { limit: 8 }) });
};
