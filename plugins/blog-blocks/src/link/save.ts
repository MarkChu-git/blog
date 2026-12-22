import type { PluginContext } from "emdash";

import { beats } from "./beats";
import { AGENT, resolveLink } from "./resolve";
import type { LinkBlock, LinkCover, LinkData } from "./types";

type Context = Pick<PluginContext, "http" | "kv" | "log" | "media">;

/** The editor saves as one types, and does not learn what was added: so it is remembered here. */
interface Remembered {
	at: number;
	link?: LinkData;
}
const DAY = 86_400_000;
const FRESH = 30 * DAY;
/** How long a site that did not answer is left alone. */
const PATIENCE = 10 * 60_000;

const PICTURES = new Map([
	["image/jpeg", "jpg"],
	// Not a type, but what some send.
	["image/jpg", "jpg"],
	["image/png", "png"],
	["image/webp", "webp"],
	["image/avif", "avif"],
	["image/gif", "gif"],
]);

const SMALLEST = 32;

/** A picture into the media library: links to those of others run out, and tell them who reads. */
async function keepPicture(
	ctx: Context,
	src: string,
	name: string,
): Promise<LinkCover | undefined> {
	try {
		const response = await ctx.http?.fetch(src, {
			headers: { "User-Agent": AGENT },
			signal: AbortSignal.timeout(8000),
		});
		const type = response?.headers.get("content-type")?.split(";")[0]?.trim() ?? "";
		const ending = PICTURES.get(type);
		if (!response?.ok || !ending || !ctx.media?.upload) {
			ctx.log.warn(`No picture from ${src}: ${String(response?.status)} ${type}`);
			return undefined;
		}
		const file = name
			.replaceAll(/[^\p{L}\p{N}]+/gu, "-")
			.replaceAll(/^-|-$/gu, "")
			.slice(0, 60);
		const { mediaId, url } = await ctx.media.upload(
			`${file}.${ending}`,
			type.replace("jpg", "jpeg"),
			await response.arrayBuffer(),
		);
		const item = await ctx.media.get(mediaId);
		// Where there is no picture some answer with a single empty pixel.
		if (item?.width && item.width < SMALLEST) {
			await ctx.media.delete?.(mediaId);
			return undefined;
		}
		return {
			src: url,
			id: mediaId,
			...(item?.width && item.height && { width: item.width, height: item.height }),
		};
	} catch (error) {
		ctx.log.warn(`No picture for a link: ${String(error)}`);
		return undefined;
	}
}

/**
 * Remembers an answer, once. The editor saves while one types, so the same link may be looked up
 * twice at a time: one answer stays, and the picture of the other goes again. All the orders in
 * which that can happen are in `tests/model/links.tla.ts`.
 */
async function remember(
	ctx: Context,
	key: string,
	revision: string | null,
	link: LinkData | undefined,
): Promise<LinkData | undefined> {
	const mine: Remembered = { at: Date.now(), link };
	const { applied } = await ctx.kv.compareAndSet(key, revision, mine);
	if (applied) {
		return link;
	}
	const first = await ctx.kv.getVersioned<Remembered>(key);
	const theirs = first?.value.link;
	if (beats(link, theirs)) {
		return remember(ctx, key, first?.revision ?? null, link);
	}
	if (link?.cover?.id) {
		await ctx.media?.delete?.(link.cover.id);
	}
	return theirs;
}

async function lookUp(ctx: Context, address: string, locale: string | undefined) {
	const key = `link:${locale ?? ""}:${address}`;
	const last = await ctx.kv.getVersioned<Remembered>(key);
	const known = last?.value;
	const age = Date.now() - (known?.at ?? 0);
	if (known && age < (known.link ? FRESH : PATIENCE)) {
		// Its picture may have been deleted from the library since.
		const id = known.link?.cover?.id;
		if (!id || (await ctx.media?.get(id))) {
			return known.link;
		}
	}
	const { http } = ctx;
	const link =
		http &&
		(await resolveLink(address, {
			fetch: http.fetch.bind(http),
			keep: keepPicture.bind(undefined, ctx),
			locale,
		}));
	return remember(ctx, key, last?.revision ?? null, link);
}

const isLink = (value: object): value is LinkBlock =>
	"_type" in value && value._type === "linkcard";

/** The links in a content value, wherever they are: columns hold blocks too. */
function findLinks(value: unknown): LinkBlock[] {
	if (Array.isArray(value)) {
		return value.flatMap((item) => findLinks(item));
	}
	if (!value || typeof value !== "object") {
		return [];
	}
	return isLink(value) ? [value] : Object.values(value).flatMap((item) => findLinks(item));
}

/**
 * Gives each link in what is about to be saved its title, picture and player. A site that does not
 * answer never stops a save: the link is then shown by its address.
 */
export async function fillLinks(
	content: Record<string, unknown>,
	ctx: Context,
	locale?: string,
): Promise<boolean> {
	const open = findLinks(content).filter(({ id, link }) => id && link?.from !== id);
	// Two of the same are asked for once.
	const answers = new Map(
		[...new Set(open.map(({ id }) => id ?? ""))].map((id) => [id, lookUp(ctx, id, locale)]),
	);
	await Promise.all(
		open.map(async (block) => {
			block.link = await answers.get(block.id ?? "");
		}),
	);
	return open.length > 0;
}
