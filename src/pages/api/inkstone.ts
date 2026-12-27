import type { APIRoute } from "astro";

import { changedSpace } from "../../inkstone/source";

/**
 * Inkstone calls this when something was published, taken back or renamed. The pages that show
 * anything of that space are forgotten, and made anew when somebody next asks for them.
 */
export const POST: APIRoute = async ({ request, cache }) => {
	const space = await changedSpace(request);
	if (!space) {
		return new Response("This was not signed by Inkstone", { status: 401 });
	}
	if (cache.enabled) {
		await cache.invalidate({ tags: [space] });
	}
	return Response.json({ cleared: space });
};
