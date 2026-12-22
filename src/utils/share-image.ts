import { env } from "cloudflare:workers";
import { createElement } from "react";
import { measure, render, type FontLoader } from "takumi-js";

import {
	BESIDE_IMAGE,
	CARD,
	pick,
	PLACES,
	TITLE_SIZES,
	titleRoom,
	toPixels,
	WALL_IMAGE,
	WALLS,
	type Companion,
} from "../ui/share/places";
import { ShareCard, ShareTitle, type ShareCardProps } from "../ui/share/ShareCard";
import { toImage } from "../ui/showcase/media";
import { subsetsFor } from "./share-fonts";

const walls = import.meta.glob<string>("../ui/share/walls/*.webp", {
	query: "?url&no-inline",
	import: "default",
	eager: true,
});

/** A file of the site itself. A Worker cannot ask its own address for one. */
async function asset(path: string, origin: string): Promise<ArrayBuffer> {
	const url = new URL(path, origin);
	const response = import.meta.env.DEV ? await fetch(url) : await env.ASSETS.fetch(url);
	if (!response.ok) {
		throw new Error(`${path}: ${response.status}`);
	}
	return response.arrayBuffer();
}

const MEDIA = "/_emdash/api/media/file/";

/** An uploaded picture in the size of its key, or nothing when it cannot be had. */
async function picture(value: unknown): Promise<ArrayBuffer | null> {
	const src = toImage(value)?.src;
	if (!src) {
		return null;
	}
	try {
		const source = await (src.startsWith(MEDIA)
			? env.MEDIA.get(src.slice(MEDIA.length))
			: fetch(src, { signal: AbortSignal.timeout(5000) }));
		const body: ReadableStream<Uint8Array> | null | undefined = source?.body;
		if (!body) {
			return null;
		}
		const { width, height } = toPixels(PLACES.picture.beside, 0.1);
		const result = await env.IMAGES.input(body)
			.transform({ width: Math.round(width), height: Math.round(height), fit: "cover" })
			.output({ format: "image/jpeg", quality: 92 });
		return await result.response().arrayBuffer();
	} catch {
		// A file that is gone, or that is no picture: the cat takes the place.
		return null;
	}
}

/** The largest size at which a title fits its key; a title too long for all of them gets the last. */
async function fit(
	card: Omit<ShareCardProps, "size">,
	fonts: FontLoader[],
	at = 0,
): Promise<number> {
	const size = TITLE_SIZES[at];
	if (at === TITLE_SIZES.length - 1) {
		return size;
	}
	const room = titleRoom(card.companion, Boolean(card.line));
	const title = createElement(ShareTitle, { title: card.title, size });
	const { height, runs, children } = await measure(title, { width: room.width, fonts });
	const lines = [runs, ...children.map((child) => child.runs)].flat();
	// A word longer than the line does not break; it sticks out.
	const isInside = lines.every((run) => run.x + run.width <= room.width + 1);
	return height <= room.height && isInside ? size : fit(card, fonts, at + 1);
}

/** Draws a share card. `image` is the entry's image field, if it has one. */
export async function shareImage(
	content: Omit<ShareCardProps, "companion" | "size">,
	origin: string,
	image?: unknown,
): Promise<Response> {
	const uploaded = await picture(image);
	const companion: Companion = uploaded ? "picture" : "cat";
	const wall = pick(content.title, WALLS[companion].length) + 1;
	const text = [content.title, content.line, content.site, content.date].join("");
	const [background, beside, fonts] = await Promise.all([
		asset(walls[`../ui/share/walls/${companion}-${wall}.webp`], origin),
		uploaded ?? asset("/cat.webp", origin),
		Promise.all(
			subsetsFor(text).map(async ({ url, weights = [undefined], ...subset }) => {
				const data = await asset(url, origin);
				return weights.map((weight) => ({ ...subset, weight, data }));
			}),
		),
	]);
	const card = { ...content, companion };
	const size = await fit(card, fonts.flat());
	const jpeg = await render(createElement(ShareCard, { ...card, size }), {
		...CARD,
		format: "jpeg",
		quality: 90,
		fonts: fonts.flat(),
		images: [
			{ src: WALL_IMAGE, data: background },
			{ src: BESIDE_IMAGE, data: beside },
		],
	});
	return new Response(new Uint8Array(jpeg), {
		headers: { "Content-Type": "image/jpeg", "Cache-Control": "public, max-age=3600" },
	});
}
