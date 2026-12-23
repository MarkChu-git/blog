/**
 * The Worker's entry. The admin is sent as TanStack Start sends any application. A page of the site
 * is finished on the server: it is sent whole, without the data it was made from, and when a part
 * of it could not be made the answer is an error, not half a page that calls itself found.
 */
import { RouterServer } from "@tanstack/react-router/ssr/server";
import {
	createStartHandler,
	defaultStreamHandler,
	defineHandlerCallback,
} from "@tanstack/react-start/server";
import { createServerEntry } from "@tanstack/react-start/server-entry";
import { renderToReadableStream } from "react-dom/server";

const handler = defineHandlerCallback(async (context) => {
	const { request, router, responseHeaders } = context;
	const { pathname } = new URL(request.url);
	if (/^\/admin(?:\/|$)/u.test(pathname)) {
		return defaultStreamHandler(context);
	}
	const errors: unknown[] = [];
	const stream = await renderToReadableStream(<RouterServer router={router} />, {
		signal: request.signal,
		onError: (error) => {
			errors.push(error);
		},
	});
	await stream.allReady;
	const page = await new Response(stream).text();
	if (errors.length > 0) {
		console.error(`${pathname} could not be rendered:`, ...errors);
		return new Response("Something went wrong here.", { status: 500 });
	}
	const result = router._serverResult;
	return new Response(page, {
		status: result?.type === "render" ? result.status : 200,
		headers: responseHeaders,
	});
});

export default createServerEntry({ fetch: createStartHandler(handler) });
