import type { APIRoute } from "astro";

import { notFound } from "../../inkstone/addresses";
import { filmAsked } from "../../link/telegram";

/** A film in a post at Telegram, for the player on this site: where its file is at this moment. */
export const GET: APIRoute = async ({ url }) => {
	const src = await filmAsked(url.searchParams);
	return src
		? new Response(null, { status: 302, headers: { Location: src, "Cache-Control": "no-store" } })
		: notFound();
};
