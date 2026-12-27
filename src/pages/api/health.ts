import type { APIRoute } from "astro";

import { listOf, SPACES } from "../../inkstone/source";

/**
 * For a service that watches the site, such as Better Stack: 200 when every space of Inkstone can
 * be read, 503 when one cannot. The pages themselves say little about that, since Cloudflare goes
 * on showing those it has; so this is kept nowhere. Anybody may ask, so it says which space it is
 * and not what went wrong.
 */
export const GET: APIRoute = async () => {
	const answers = await Promise.allSettled(SPACES.map((space) => listOf(space)));
	const isUp = answers.every(({ status }) => status === "fulfilled");
	return Response.json(
		{
			status: isUp ? "ok" : "down",
			spaces: Object.fromEntries(
				SPACES.map((space, i) => [space, answers[i].status === "fulfilled" ? "ok" : "down"]),
			),
		},
		{ status: isUp ? 200 : 503, headers: { "Cache-Control": "no-store" } },
	);
};
