const handler = {
	fetch(request: Request): Response {
		return new Response(`astro:${new URL(request.url).pathname}`);
	},
};

export default handler;
