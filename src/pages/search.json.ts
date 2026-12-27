import type { APIRoute } from "astro";

import { toLocale } from "../i18n/locale";
import { search } from "../utils/search";
import { cleanQuery } from "../utils/search-query";

/** What the command palette asks. */
export const GET: APIRoute = async ({ url, currentLocale }) => {
	const query = cleanQuery(url.searchParams.get("q"));
	return Response.json({ items: await search(query, toLocale(currentLocale), { limit: 8 }) });
};
