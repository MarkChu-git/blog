import type { APIRoute } from "astro";

/**
 * Inkstone names the language in the address of every translation. English has no prefix here. The
 * path is taken as it was sent, still encoded: decoded, a tab in it could make another site of it.
 */
export const GET: APIRoute = ({ url: { pathname, search }, redirect }) =>
	redirect(`/${pathname.slice("/en/".length).replace(/^\/+/u, "")}${search}`, 301);
