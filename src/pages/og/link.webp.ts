import type { APIRoute } from "astro";
import { env } from "cloudflare:workers";

import { notFound } from "../../inkstone/addresses";
import { readPicture } from "../../link/picture";

/** The picture of a link card, from the site it is of. */
export const GET: APIRoute = async ({ url, cache }) => {
	/** A site that is down for a minute is not without a picture for a day. */
	const missing = () => {
		if (cache.enabled) {
			cache.set(false);
		}
		return notFound();
	};
	const asked = await readPicture(url.searchParams);
	if (!asked) {
		return missing();
	}
	try {
		const { ok, body } = await fetch(asked.src, {
			// Wikipedia gives nothing to somebody without a name.
			headers: {
				Accept: "image/avif,image/webp,image/*",
				"User-Agent": "Mozilla/5.0 (compatible; LinkPicture/1.0)",
			},
			signal: AbortSignal.timeout(8000),
		});
		if (!ok || !body) {
			return missing();
		}
		const picture = await env.IMAGES.input(body as ReadableStream<Uint8Array>)
			.transform({ width: asked.width, fit: "scale-down" })
			.output({ format: "image/webp", quality: 82 });
		const response = picture.response();
		response.headers.set("Cache-Control", "public, max-age=86400");
		return response;
	} catch {
		// Too slow, gone, or no picture: the card does without (src/scripts/blocks.ts).
		return missing();
	}
};
