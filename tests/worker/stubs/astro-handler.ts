/**
 * What the site's Astro handler was last called with, so tests can check the Worker forwards it
 * intact.
 */
export const astroCalls: { request: Request; env: unknown; ctx: unknown }[] = [];

const handler = {
	fetch(request: Request, env?: unknown, ctx?: unknown): Response {
		astroCalls.push({ request, env, ctx });
		return new Response(`astro:${new URL(request.url).pathname}`);
	},
};

export default handler;
