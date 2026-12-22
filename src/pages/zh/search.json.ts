import type { APIRoute } from "astro";

import { searchChinese } from "../../utils/chinese-search";
import { cleanQuery } from "../../utils/search-query";

/** What the command palette asks on a Chinese page, in the shape of EmDash's search API. */
export const GET: APIRoute = async ({ url }) => {
	const items = await searchChinese(cleanQuery(url.searchParams.get("q")), { limit: 8 });
	return Response.json({ data: { items } });
};
