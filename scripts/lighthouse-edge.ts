import { brotliCompressSync, constants, gzipSync } from "node:zlib";

/**
 * A stand-in for Cloudflare's edge, for Lighthouse runs.
 *
 * The site is served from Cloudflare, which compresses text responses (HTML, CSS, JavaScript, JSON,
 * SVG) with Brotli or gzip before they leave the edge. `astro preview` serves the same files
 * without any compression, so Lighthouse sees about 1.1 MB where visitors download about 0.35 MB,
 * and the performance score reflects a server nobody uses. This proxy sits in front of the preview
 * server and adds only that one thing: it compresses the same text types, with the same
 * `Accept-Encoding` negotiation. Nothing else is changed.
 *
 * Used by config/lighthouserc.json (`collect.startServerCommand`). Start `astro preview` on port
 * 4321 first (see the Lighthouse job in .github/workflows/ci.yml); this listens on 4322.
 *
 * Environment: LH_UPSTREAM (default http://localhost:4321), LH_PORT (default 4322).
 */
import { serve } from "bun";

const UPSTREAM = process.env.LH_UPSTREAM ?? "http://localhost:4321";
const PORT = Number(process.env.LH_PORT ?? 4322);

// What Cloudflare compresses by default. Fonts (woff2) and images are already compressed.
const COMPRESSIBLE =
	/^(text\/|application\/(javascript|x-javascript|json|ld\+json|manifest\+json|xml|rss\+xml|atom\+xml)|image\/svg\+xml)/u;

const cache = new Map<string, Uint8Array<ArrayBuffer>>();

function compress(body: Uint8Array<ArrayBuffer>, encoding: "br" | "gzip") {
	const key = `${encoding}:${Bun.hash(body)}`;
	let out = cache.get(key);
	if (!out) {
		out =
			encoding === "br"
				? new Uint8Array(
						brotliCompressSync(body, { params: { [constants.BROTLI_PARAM_QUALITY]: 5 } }),
					)
				: new Uint8Array(gzipSync(body, { level: 6 }));
		cache.set(key, out);
	}
	return out;
}

serve({
	port: PORT,
	async fetch(req) {
		const url = new URL(req.url);
		const upstream = await fetch(`${UPSTREAM}${url.pathname}${url.search}`, {
			method: req.method,
			headers: req.headers,
			redirect: "manual",
		});
		const headers = new Headers(upstream.headers);
		const type = headers.get("content-type") ?? "";
		const accept = req.headers.get("accept-encoding") ?? "";
		const encoding = /\bbr\b/u.test(accept) ? "br" : /\bgzip\b/u.test(accept) ? "gzip" : null;
		if (
			req.method !== "GET" ||
			encoding === null ||
			headers.has("content-encoding") ||
			!COMPRESSIBLE.test(type)
		) {
			return new Response(upstream.body, { status: upstream.status, headers });
		}
		const body = compress(await bytes(upstream), encoding);
		headers.set("content-encoding", encoding);
		headers.set("vary", "Accept-Encoding");
		headers.delete("content-length");
		return new Response(body, { status: upstream.status, headers });
	},
});

async function bytes(res: Response): Promise<Uint8Array<ArrayBuffer>> {
	return new Uint8Array(await res.arrayBuffer());
}

console.log(`edge proxy listening on :${PORT} -> ${UPSTREAM}`);
