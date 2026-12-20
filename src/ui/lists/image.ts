export interface ResolvedImage {
	src: string;
	alt: string;
	width?: number;
	height?: number;
}

const dimension = (v: unknown): number | undefined =>
	typeof v === "number" && Number.isFinite(v) && v > 0 ? v : undefined;

/**
 * Turn an emdash media value (`featured_image`) into plain `<img>` props. Same URL logic as the
 * article page: an explicit `src`, else the local media endpoint keyed by `meta.storageKey` /
 * `id`.
 */
export function resolveImage(value: unknown): ResolvedImage | undefined {
	if (!value || typeof value !== "object") {
		return undefined;
	}
	const img = value as Record<string, unknown>;
	const alt = typeof img.alt === "string" ? img.alt : "";
	const size = { width: dimension(img.width), height: dimension(img.height) };

	if (typeof img.src === "string" && img.src) {
		return { src: img.src, alt, ...size };
	}

	const meta = img.meta as Record<string, unknown> | undefined;
	const key =
		(typeof meta?.storageKey === "string" ? meta.storageKey : undefined) ??
		(typeof img.id === "string" ? img.id : undefined);
	return key ? { src: `/_emdash/api/media/file/${key}`, alt, ...size } : undefined;
}
